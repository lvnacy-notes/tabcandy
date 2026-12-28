/** @file Tab navigation: closing, duplicate detection, cycling and the closed-tabs ring. */
import {
	App,
	EventRef,
	ViewState,
	WorkspaceLeaf,
} from 'obsidian';
import {
	CLOSED_TABS_LIMIT,
	TAB_CANDY_VIEW_TYPE,
	ClosedTabEntry,
	TabRecord
} from '../types';

/** The latest snapshot of each live leaf worth remembering. */
const snapshots = new Map<WorkspaceLeaf, ClosedTabEntry>();

/** The closed tabs, oldest first. */
const closedTabsRing: ClosedTabEntry[] = [];

/**
 * Closes every duplicate tab, keeping one survivor per duplicate set. Reveals the survivor when the current tab was closed.
 *
 * @param app - The Obsidian app.
 */
export function closeDuplicateTabs(app: App): void {
	const plan = planDuplicateClosures(
		getRootLeaves(app).map(toTabRecord),
		app.workspace.getMostRecentLeaf()
	);
	const doomed = new Set(plan.close);
	closeLeaves(
		app,
		(leaf) => doomed.has(leaf),
		false
	);
	if (plan.reveal) {
		void app.workspace.revealLeaf(plan.reveal);
	}
}

/**
 * Closes every root leaf `shouldClose` selects, except pinned leaves and leaves whose state can't be read. Leaves are collected before any is closed.
 *
 * @param app - The Obsidian app.
 * @param shouldClose - Tests a leaf and its view state.
 * @param remember - Whether the closed leaves are recorded for reopening.
 */
export function closeLeaves(
	app: App,
	shouldClose: (
		leaf: WorkspaceLeaf,
		viewState: ViewState
	) => boolean,
	remember: boolean
): void {
	const doomed: WorkspaceLeaf[] = [];
	for (const leaf of getRootLeaves(app)) {
		const viewState = readViewState(leaf);
		if (viewState === null || viewState.pinned === true) {
			continue;
		}
		if (shouldClose(
			leaf,
			viewState
		)) {
			doomed.push(leaf);
		}
	}
	for (const leaf of doomed) {
		if (!remember) {
			forgetLeaf(leaf);
		}
		leaf.detach();
	}
}

/**
 * Closes every tab except the most recent one. Closes nothing when there is no most recent root leaf.
 *
 * @param app - The Obsidian app.
 */
export function closeOtherTabs(app: App): void {
	const current = app.workspace.getMostRecentLeaf();
	if (current === null || !getRootLeaves(app).includes(current)) {
		return;
	}
	closeLeaves(
		app,
		(leaf) => leaf !== current,
		true
	);
}

/**
 * Closes every tab whose file is in a folder.
 *
 * @param app - The Obsidian app.
 * @param folderPath - Vault-relative folder path; empty is the vault root.
 * @param recursive - Whether files in descendant folders count.
 */
export function closeTabsInFolder(
	app: App,
	folderPath: string,
	recursive: boolean
): void {
	closeLeaves(
		app,
		(_leaf, viewState) => {
			const path = getViewStateFilePath(viewState);
			return path !== null && isUnderFolder(
				path,
				folderPath,
				recursive
			);
		},
		true
	);
}

/**
 * Focuses the first root leaf other than `host` that shows a file, whatever its view type.
 *
 * @param app - The Obsidian app.
 * @param path - Vault-relative path of the file.
 * @param host - The leaf to skip.
 * @returns True when a leaf was focused; false leaves the workspace untouched.
 */
export function focusOpenLeaf(
	app: App,
	path: string,
	host: WorkspaceLeaf
): boolean {
	const existing = getRootLeaves(app).find((leaf) => leaf !== host && getLeafFilePath(leaf) === path);
	if (!existing) {
		return false;
	}
	app.workspace.setActiveLeaf(
		existing,
		{ focus: true }
	);
	return true;
}

/**
 * Removes a leaf's snapshot so closing it is not recorded.
 *
 * @param leaf - The leaf.
 */
function forgetLeaf(leaf: WorkspaceLeaf): void {
	snapshots.delete(leaf);
}

/**
 * Gets the element next to `current`, wrapping at either end.
 *
 * @param leaves - The elements, in order.
 * @param current - The element to start from.
 * @param direction - `1` for the next element, `-1` for the previous.
 * @returns The adjacent element, or null when `current` isn't in the list or the list has fewer than two elements.
 */
export function getAdjacentLeaf<T>(
	leaves: T[],
	current: T,
	direction: 1 | -1
): T | null {
	const index = leaves.indexOf(current);
	if (index === -1 || leaves.length < 2) {
		return null;
	}
	return leaves[(index + direction + leaves.length) % leaves.length];
}

/**
 * Lists the closed tabs.
 *
 * @returns The closed tabs, newest first.
 */
export function getClosedTabs(): readonly ClosedTabEntry[] {
	return [...closedTabsRing].reverse();
}

/**
 * Gets the file path of a leaf's view.
 *
 * @param leaf - The leaf.
 * @returns The path, or null when the view has no file or its state can't be read.
 */
function getLeafFilePath(leaf: WorkspaceLeaf): string | null {
	const viewState = readViewState(leaf);
	return viewState === null ? null : getViewStateFilePath(viewState);
}

/**
 * Lists the root leaves, the tabs as opposed to sidebar panels.
 *
 * @param app - The Obsidian app.
 * @returns The leaves.
 */
function getRootLeaves(app: App): WorkspaceLeaf[] {
	const leaves: WorkspaceLeaf[] = [];
	app.workspace.iterateRootLeaves((leaf) => {
		leaves.push(leaf);
	});
	return leaves;
}

/**
 * Gets the file path in a view state's `state.file`.
 *
 * @param viewState - The view state.
 * @returns The path, or null when the state holds none.
 */
export function getViewStateFilePath(viewState: ViewState): string | null {
	const { file } = viewState.state ?? {};
	return typeof file === 'string' ? file : null;
}

/**
 * Focuses the tab next to the most recent one among the root leaves, wrapping at either end. Does nothing when there is no most recent leaf or it isn't a root leaf.
 *
 * @param app - The Obsidian app.
 * @param direction - `1` for the next tab, `-1` for the previous.
 */
export function goToAdjacentTab(app: App, direction: 1 | -1): void {
	const current = app.workspace.getMostRecentLeaf();
	if (current === null) {
		return;
	}

	const next = getAdjacentLeaf(
		getRootLeaves(app),
		current,
		direction
	);
	if (next) {
		app.workspace.setActiveLeaf(
			next,
			{ focus: true }
		);
	}
}

/**
 * Tests whether a view state belongs to a linked group.
 *
 * @param viewState - The view state.
 * @returns True when its `group` is set.
 */
function isLinked(viewState: ViewState): boolean {
	return viewState.group !== undefined && viewState.group !== null;
}

/**
 * Tests whether a file path falls under a folder.
 *
 * @param filePath - Vault-relative path of the file.
 * @param folderPath - Vault-relative folder path; empty is the vault root.
 * @param recursive - Whether files in descendant folders count; otherwise only direct children do.
 * @returns True when the path is under the folder.
 */
export function isUnderFolder(
	filePath: string,
	folderPath: string,
	recursive: boolean
): boolean {
	if (filePath === folderPath) {
		return true;
	}
	if (recursive) {
		return folderPath === '' || filePath.startsWith(`${folderPath}/`);
	}
	const lastSlash = filePath.lastIndexOf('/');
	const parentPath = lastSlash === -1 ? '' : filePath.slice(
		0,
		lastSlash
	);
	return parentPath === folderPath;
}

/**
 * Tests whether a view state is worth recording for reopening. The Tab Candy view and empty panes are not.
 *
 * @param viewState - The view state.
 * @returns True when it is worth recording.
 */
function isWorthRemembering(viewState: ViewState): boolean {
	return viewState.type !== TAB_CANDY_VIEW_TYPE && viewState.type !== 'empty';
}

/**
 * Records the snapshot of every leaf that has left the root leaves, then refreshes the snapshots of the rest.
 *
 * @param app - The Obsidian app.
 */
function onLayoutChange(app: App): void {
	const current = new Set<WorkspaceLeaf>();
	app.workspace.iterateRootLeaves((leaf) => current.add(leaf));

	for (const [
		leaf,
		entry
	] of snapshots) {
		if (!current.has(leaf)) {
			pushClosedTab(
				closedTabsRing,
				entry
			);
			snapshots.delete(leaf);
		}
	}
	current.forEach(refreshSnapshot);
}

/**
 * Decides which leaves of each duplicate set to close. The survivor is the protected leaf if there is one (then every unprotected leaf closes), otherwise the current leaf if it is in the set, otherwise the first. `reveal` is the survivor of the current leaf's set when the current leaf is closed.
 *
 * @param records - The tab records.
 * @param current - The current leaf.
 * @returns The leaves to close and the leaf to reveal.
 */
export function planDuplicateClosures(
	records: TabRecord[],
	current: WorkspaceLeaf | null
): {
	close: WorkspaceLeaf[];
	reveal: WorkspaceLeaf | null
} {
	const sets = new Map<string, TabRecord[]>();
	for (const record of records) {
		if (record.key === null) {
			continue;
		}
		const set = sets.get(record.key);
		if (set) {
			set.push(record);
		} else {
			sets.set(
				record.key,
				[record]
			);
		}
	}

	const close: WorkspaceLeaf[] = [];
	let reveal: WorkspaceLeaf | null = null;
	for (const set of sets.values()) {
		if (set.length < 2) {
			continue;
		}
		const keeper =
			set.find((record) => record.isProtected) ??
			set.find((record) => record.leaf === current) ??
			set[0];
		for (const record of set) {
			if (record === keeper || record.isProtected) {
				continue;
			}
			close.push(record.leaf);
			if (record.leaf === current) {
				reveal = keeper.leaf;
			}
		}
	}
	return {
		close,
		reveal
	};
}

/**
 * Appends an entry to a closed-tabs ring, dropping the oldest entries past `CLOSED_TABS_LIMIT`.
 *
 * @param ring - The ring, oldest first.
 * @param entry - The entry.
 */
export function pushClosedTab(ring: ClosedTabEntry[], entry: ClosedTabEntry): void {
	ring.push(entry);
	while (ring.length > CLOSED_TABS_LIMIT) {
		ring.shift();
	}
}

/**
 * Reads a leaf's view state.
 *
 * @param leaf - The leaf.
 * @returns The state, or null when it can't be read.
 */
function readViewState(leaf: WorkspaceLeaf): ViewState | null {
	try {
		return leaf.getViewState();
	} catch {
		return null;
	}
}

/**
 * Starts tracking closed tabs once the workspace is ready: snapshots every leaf, then keeps the snapshots current on layout, active-leaf and file-open events.
 *
 * @param app - The Obsidian app.
 * @param registerEvent - Registers each listener with the owning component.
 */
export function registerTabTracking(
	app: App,
	registerEvent: (eventRef: EventRef) => void
): void {
	app.workspace.onLayoutReady(() => {
		refreshAllSnapshots(app);
		registerEvent(app.workspace.on(
			'layout-change',
			() => onLayoutChange(app)
		));
		registerEvent(app.workspace.on(
			'active-leaf-change',
			() => refreshAllSnapshots(app)
		));
		registerEvent(app.workspace.on(
			'file-open',
			() => refreshAllSnapshots(app)
		));
	});
}

/**
 * Refreshes the snapshot of every root leaf.
 *
 * @param app - The Obsidian app.
 */
function refreshAllSnapshots(app: App): void {
	app.workspace.iterateRootLeaves(refreshSnapshot);
}

/**
 * Refreshes a leaf's snapshot from its current state. Drops it when the leaf is not worth remembering, and keeps it when the state can't be read.
 *
 * @param leaf - The leaf.
 */
function refreshSnapshot(leaf: WorkspaceLeaf): void {
	const viewState = readViewState(leaf);
	if (viewState === null) {
		return;
	}
	if (!isWorthRemembering(viewState)) {
		snapshots.delete(leaf);
		return;
	}
	const sanitized = { ...viewState };
	delete sanitized.group;
	delete sanitized.active;
	snapshots.set(
		leaf,
		{
			viewState: sanitized,
			title: leaf.getDisplayText()
		}
	);
}

/**
 * Removes an entry from the closed-tabs ring by reference. Does nothing when it isn't in the ring.
 *
 * @param entry - The entry.
 */
export function removeClosedTab(entry: ClosedTabEntry): void {
	const index = closedTabsRing.indexOf(entry);
	if (index !== -1) {
		closedTabsRing.splice(
			index,
			1
		);
	}
}

/**
 * Reopens a closed tab, removing its entry from the ring first.
 *
 * @param app - The Obsidian app.
 * @param entry - The entry.
 * @param target - The leaf to reopen into; a new tab when omitted.
 */
export async function reopenClosedTab(
	app: App,
	entry: ClosedTabEntry,
	target?: WorkspaceLeaf
): Promise<void> {
	removeClosedTab(entry);
	const leaf = target ?? app.workspace.getLeaf('tab');
	await leaf.setViewState({
		...entry.viewState,
		active: true
	});
	await app.workspace.revealLeaf(leaf);
}

/**
 * Reopens the newest closed tab in a new tab. Does nothing when none was closed.
 *
 * @param app - The Obsidian app.
 */
export function reopenLastClosedTab(app: App): void {
	const [newest] = getClosedTabs();
	if (newest) {
		void reopenClosedTab(
			app,
			newest
		);
	}
}

/**
 * Clears the snapshots and the closed-tabs ring.
 */
export function resetTabTrackingState(): void {
	snapshots.clear();
	closedTabsRing.length = 0;
}

/**
 * Builds the duplicate-detection record of a leaf. Its key is the view type and file path, or null without a file. A leaf that is pinned, linked or unreadable is protected.
 *
 * @param leaf - The leaf.
 * @returns The record.
 */
export function toTabRecord(leaf: WorkspaceLeaf): TabRecord {
	const viewState = readViewState(leaf);
	if (viewState === null) {
		return {
			leaf,
			key: null,
			isProtected: true
		};
	}
	const file = getViewStateFilePath(viewState);
	return {
		leaf,
		key: file === null ? null : JSON.stringify([
			viewState.type,
			file
		]),
		isProtected: viewState.pinned === true || isLinked(viewState),
	};
}