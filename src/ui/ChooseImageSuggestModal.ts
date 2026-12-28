/** @file Modal that picks a vault image. */
import {
	App,
	FuzzySuggestModal,
	TFile
} from 'obsidian';
import { BACKGROUND_IMAGE_EXTENSIONS } from '../types';

/** Fuzzy-picks an image file of the vault. */
class ChooseImageSuggestModal extends FuzzySuggestModal<TFile> {
	onSubmit: (result: TFile) => void;

	/**
	 * Creates the modal.
	 *
	 * @param app - The Obsidian app.
	 * @param onSubmit - Called with the chosen image.
	 */
	constructor(app: App, onSubmit: (result: TFile) => void) {
		super(app);
		this.onSubmit = onSubmit;
	}

	/**
	 * Lists the vault's files with a supported image extension.
	 *
	 * @returns The images.
	 */
	getItems(): TFile[] {
		return this.app.vault
			.getFiles()
			.filter((f) => BACKGROUND_IMAGE_EXTENSIONS.includes(f.extension.toLowerCase()));
	}

	/**
	 * Gets the text an image is matched and shown by.
	 *
	 * @param item - The image.
	 * @returns Its file name.
	 */
	getItemText(item: TFile): string {
		return item.name;
	}

	/**
	 * Reports the chosen image and closes the modal.
	 *
	 * @param item - The chosen image.
	 * @param _evt - The event that chose it.
	 */
	onChooseItem(item: TFile, _evt: MouseEvent | KeyboardEvent): void {
		this.onSubmit(item);
		this.close();
	}
}

export default ChooseImageSuggestModal;