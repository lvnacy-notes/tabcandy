/** @file Modal that picks a vault folder. */
import {
	App,
	FuzzySuggestModal,
	TFolder
} from 'obsidian';

/** Fuzzy-picks a folder of the vault. */
export default class ChooseFolderModal extends FuzzySuggestModal<TFolder> {
	onSubmit: (result: TFolder) => void;

	/**
	 * Creates the modal.
	 *
	 * @param app - The Obsidian app.
	 * @param onSubmit - Called with the chosen folder.
	 */
	constructor(app: App, onSubmit: (result: TFolder) => void) {
		super(app);
		this.onSubmit = onSubmit;
	}

	/**
	 * Lists every folder of the vault, the root included.
	 *
	 * @returns The folders.
	 */
	getItems(): TFolder[] {
		return this.app.vault
			.getAllLoadedFiles()
			.filter((file): file is TFolder => file instanceof TFolder);
	}

	/**
	 * Gets the text a folder is matched and shown by.
	 *
	 * @param item - The folder.
	 * @returns Its path, or `/` for the root.
	 */
	getItemText(item: TFolder): string {
		return item.path || '/';
	}

	/**
	 * Reports the chosen folder and closes the modal.
	 *
	 * @param item - The chosen folder.
	 * @param _evt - The event that chose it.
	 */
	onChooseItem(item: TFolder, _evt: MouseEvent | KeyboardEvent): void {
		this.onSubmit(item);
		this.close();
	}
}