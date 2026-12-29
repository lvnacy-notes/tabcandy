/** @file Modal that picks a vault markdown file. */
import {
	App,
	FuzzySuggestModal,
	TFile
} from 'obsidian';

/** Fuzzy-picks a markdown file of the vault. */
export default class ChooseMarkdownFileModal extends FuzzySuggestModal<TFile> {
	onSubmit: (result: TFile) => void;

	/**
	 * Creates the modal.
	 *
	 * @param app - The Obsidian app.
	 * @param onSubmit - Called with the chosen file.
	 */
	constructor(app: App, onSubmit: (result: TFile) => void) {
		super(app);
		this.onSubmit = onSubmit;
	}

	/**
	 * Lists the vault's markdown files.
	 *
	 * @returns The files.
	 */
	getItems(): TFile[] {
		return this.app.vault.getMarkdownFiles();
	}

	/**
	 * Gets the text a file is matched and shown by.
	 *
	 * @param item - The file.
	 * @returns Its path.
	 */
	getItemText(item: TFile): string {
		return item.path;
	}

	/**
	 * Reports the chosen file and closes the modal.
	 *
	 * @param item - The chosen file.
	 * @param _evt - The event that chose it.
	 */
	onChooseItem(item: TFile, _evt: MouseEvent | KeyboardEvent): void {
		this.onSubmit(item);
		this.close();
	}
}