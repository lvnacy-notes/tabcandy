/** @file Modal that picks a search provider. */
import {
	App,
	FuzzySuggestModal
} from 'obsidian';
import { listSearchProviderCommands } from '../newtab/pluginCommands';
import {
	SEARCH_PROVIDER,
	SearchProvider,
	TabCandySettings
} from '../types';

/** Fuzzy-picks a search provider among the commands of the allowed plugins. */
class ChooseSearchProvider extends FuzzySuggestModal<SearchProvider> {
	settings: TabCandySettings;
	onSubmit: (result: SearchProvider) => void;

	/**
	 * Creates the modal.
	 *
	 * @param app - The Obsidian app.
	 * @param settings - The settings.
	 * @param onSubmit - Called with the chosen provider.
	 */
	constructor(
		app: App,
		settings: TabCandySettings,
		onSubmit: (result: SearchProvider) => void
	) {
		super(app);
		this.settings = settings;
		this.onSubmit = onSubmit;
	}

	/**
	 * Lists the providers the allowed plugins offer.
	 *
	 * @returns The providers.
	 */
	getItems(): SearchProvider[] {
		return listSearchProviderCommands(
			this.app,
			SEARCH_PROVIDER
		);
	}

	/**
	 * Gets the text a provider is matched and shown by.
	 *
	 * @param item - The provider.
	 * @returns Its display name.
	 */
	getItemText(item: SearchProvider): string {
		return item.display;
	}

	/**
	 * Reports the chosen provider and closes the modal.
	 *
	 * @param item - The chosen provider.
	 * @param _evt - The event that chose it.
	 */
	onChooseItem(item: SearchProvider, _evt: MouseEvent | KeyboardEvent): void {
		this.onSubmit(item);
		this.close();
	}
}

export default ChooseSearchProvider;