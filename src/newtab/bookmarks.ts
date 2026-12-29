/** @file Reads the Bookmarks core plugin's files and groups. */
import {
	App,
	TFile
} from 'obsidian';
import {
	BOOKMARK_SOURCE,
	TabCandySettings
} from '../types';

/** Any entry in the item tree. */
type BookmarkItem = BookmarkFileItem | BookmarkGroupItem | BookmarkItemBase;

/**
 * Reads the item tree of the Bookmarks core plugin. Returns an empty list when the plugin is disabled, missing or has an unexpected shape.
 *
 * @param app - The Obsidian app.
 * @returns The top-level entries.
 */
const getBookmarkItems = (app: App | undefined): BookmarkItem[] => {
	if (!app) {return [];}

	const bookmarksPlugin = (app as AppWithInternalPlugins).internalPlugins
		?.plugins?.bookmarks;

	if (!bookmarksPlugin?.enabled) {
		return [];
	}

	const items = bookmarksPlugin.instance?.items;

	return Array.isArray(items) ? (items as BookmarkItem[]) : [];
};

/**
 * Narrows an entry to a bookmarked file.
 *
 * @param item - The entry.
 * @returns True when `item` is a file bookmark with a path.
 */
const isBookmarkFileItem = (item: BookmarkItem): item is BookmarkFileItem =>
	item?.type === 'file' && typeof (item as BookmarkFileItem).path === 'string';

/**
 * Narrows an entry to a group.
 *
 * @param item - The entry.
 * @returns True when `item` is a group with an item list.
 */
const isBookmarkGroupItem = (item: BookmarkItem): item is BookmarkGroupItem =>
	item?.type === 'group' && Array.isArray((item as BookmarkGroupItem).items);

/**
 * Collects every file bookmark, descending into groups.
 *
 * @param items - The entries to flatten.
 * @returns The file bookmarks.
 */
const flattenBookmarks = (items: BookmarkItem[]): BookmarkFileItem[] => {
	let flattened: BookmarkFileItem[] = [];

	items.forEach((item) => {
		if (isBookmarkFileItem(item)) {
			flattened.push(item);
		} else if (isBookmarkGroupItem(item)) {
			flattened = flattened.concat(flattenBookmarks(item.items));
		}
	});

	return flattened;
};

/**
 * Collects the file bookmarks of the group with a title, found anywhere in the tree. Returns an empty list when no group has that title.
 *
 * @param title - Title of the group.
 * @param items - The entries to search.
 * @returns The group's file bookmarks.
 */
const getBookmarksByGroupName = (
	title: string,
	items: BookmarkItem[]
): BookmarkFileItem[] => {
	let flattened: BookmarkFileItem[] = [];

	items.forEach((item) => {
		if (!isBookmarkGroupItem(item)) {return;}

		if (item.title === title) {
			flattened = flattenBookmarks(item.items);
		} else {
			const nested = getBookmarksByGroupName(
				title,
				item.items
			);
			if (nested.length > 0) {
				flattened = nested;
			}
		}
	});

	return flattened;
};

/**
 * Lists the bookmarked files that exist in the vault: every bookmark, or only those in the configured group. Returns an empty list when Bookmarks is unavailable or the group is missing.
 *
 * @param app - The Obsidian app.
 * @param settings - The settings holding the bookmark source and group.
 * @returns The bookmarked files.
 */
export const getBookmarks = (
	app: App | undefined,
	settings: TabCandySettings
): TFile[] => {
	const items = getBookmarkItems(app);

	const fileBookmarks =
		settings.bookmarkSource === BOOKMARK_SOURCE.GROUP
			? getBookmarksByGroupName(
				settings.bookmarkGroup,
				items
			)
			: flattenBookmarks(items);

	return fileBookmarks
		.map((bookmark) => app?.vault.getAbstractFileByPath(bookmark.path))
		.filter((file): file is TFile => file instanceof TFile);
};

/**
 * Collects every group in the tree with its title and path.
 *
 * @param items - The entries to flatten.
 * @param parentPath - Path of the group holding `items`, or null at the root.
 * @returns The groups.
 */
const flattenBookmarkGroups = (
	items: BookmarkItem[],
	parentPath: string | null = null
): BookmarkGroupOption[] => {
	let flattened: BookmarkGroupOption[] = [];

	items.forEach((item) => {
		if (!isBookmarkGroupItem(item)) {return;}

		const path = parentPath ? `${parentPath}/${item.title}` : item.title;
		flattened.push({
			title: item.title,
			path
		});
		flattened = flattened.concat(flattenBookmarkGroups(
			item.items,
			path
		));
	});

	return flattened;
};

/**
 * Lists every bookmark group. Returns an empty list when Bookmarks is unavailable.
 *
 * @param app - The Obsidian app.
 * @returns The groups.
 */
export const getBookmarkGroups = (app: App): BookmarkGroupOption[] =>
	flattenBookmarkGroups(getBookmarkItems(app));

/** The `App` with its private `internalPlugins` registry. */
interface AppWithInternalPlugins extends App {
	internalPlugins: { plugins: Record<string, BookmarksInternalPlugin | undefined>; };
}

/** A bookmarked file. */
interface BookmarkFileItem extends BookmarkItemBase {
	type: 'file';
	path: string;
}

/** A group of bookmarks. */
interface BookmarkGroupItem extends BookmarkItemBase {
	type: 'group';
	title: string;
	items: BookmarkItem[];
}

/** A bookmark group's title and its path, the titles from the root joined by `/`. */
interface BookmarkGroupOption {
	title: string;
	path: string;
}

/** The Bookmarks core plugin's private runtime shape. */
interface BookmarksInternalPlugin {
	enabled?: boolean;
	instance?: { items?: unknown; };
}

/** An entry in the Bookmarks core plugin's item tree. Types other than `file` and `group` are skipped. */
interface BookmarkItemBase {
	type: string;
	title?: string;
}