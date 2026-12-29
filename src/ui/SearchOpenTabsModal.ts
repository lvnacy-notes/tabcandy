/** @file Modal that searches the open tabs. */
import {
	App,
	FuzzySuggestModal,
	WorkspaceLeaf
} from 'obsidian';

/** Fuzzy-picks an open tab and reveals it. */
export default class SearchOpenTabsModal extends FuzzySuggestModal<WorkspaceLeaf> {
	/**
	 * Creates the modal.
	 *
	 * @param app - The Obsidian app.
	 */
	constructor(app: App) {
		super(app);
	}

	/**
	 * Lists the root leaves.
	 *
	 * @returns The leaves.
	 */
	getItems(): WorkspaceLeaf[] {
		const leaves: WorkspaceLeaf[] = [];
		this.app.workspace.iterateRootLeaves((leaf) => {
			leaves.push(leaf);
		});
		return leaves;
	}

	/**
	 * Gets the text a tab is matched and shown by.
	 *
	 * @param item - The leaf.
	 * @returns Its display text.
	 */
	getItemText(item: WorkspaceLeaf): string {
		return item.getDisplayText();
	}

	/**
	 * Reveals the chosen tab and closes the modal.
	 *
	 * @param item - The chosen leaf.
	 * @param _evt - The event that chose it.
	 */
	onChooseItem(item: WorkspaceLeaf, _evt: MouseEvent | KeyboardEvent): void {
		void this.app.workspace.revealLeaf(item);
		this.close();
	}
}