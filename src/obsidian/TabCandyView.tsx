/** @file The Obsidian view that hosts the new-tab app. */
import { WorkspaceLeaf } from 'obsidian';
import { ReactItemView } from './ReactItemView';
import ReactApp from '../app/App';
import SettingsStore from '../settings/SettingsStore';
import { TAB_CANDY_VIEW_TYPE } from '../types';

/** The new-tab view. Renders the React app into its content element. */
export class TabCandyView extends ReactItemView {
	settingsStore: SettingsStore;
	protected readonly hostClass = 'tabcandy';

	/**
	 * Creates the new-tab view.
	 *
	 * @param settingsStore - Store holding the settings.
	 * @param leaf - The leaf hosting the view.
	 */
	constructor(
		settingsStore: SettingsStore,
		leaf: WorkspaceLeaf
	) {
		super(leaf);
		this.settingsStore = settingsStore;
		this.navigation = true;
	}

	/**
	 * Gets the tab's title.
	 *
	 * @returns The title.
	 */
	getDisplayText() {
		return 'New tab';
	}

	/**
	 * Gets the tab's icon.
	 *
	 * @returns The icon id; empty for none.
	 */
	getIcon() {
		return '';
	}

	/**
	 * Gets the view type.
	 *
	 * @returns The view type id.
	 */
	getViewType() {
		return TAB_CANDY_VIEW_TYPE;
	}

	/**
	 * Builds the new-tab app.
	 *
	 * @returns The app element.
	 */
	protected renderApp() {
		return <ReactApp
			app = { this.app }
			settingsStore = { this.settingsStore }
			leaf = { this.leaf }
		/>;
	}
}