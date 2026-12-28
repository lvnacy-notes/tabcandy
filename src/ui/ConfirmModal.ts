/** @file Modal that asks for a confirmation. */
import {
	Modal,
	Setting,
	App
} from 'obsidian';

/** Asks the user to confirm an action. */
class ConfirmModal extends Modal {
	_onConfirm: () => void;
	_title: string;
	_text: string;
	_confirmButtonText: string;
	_cancelButtonText: string;

	/**
	 * Creates the modal.
	 *
	 * @param app - The Obsidian app.
	 * @param onConfirm - Called when the user confirms.
	 * @param title - Heading of the modal.
	 * @param text - Body text.
	 * @param confirmButtonText - Label of the confirm button.
	 * @param cancelButtonText - Label of the cancel button.
	 */
	constructor(
		app: App,
		onConfirm: () => void,
		title: string,
		text: string,
		confirmButtonText: string,
		cancelButtonText: string = 'Cancel'
	) {
		super(app);

		this._onConfirm = onConfirm;
		this._title = title;
		this._text = text;
		this._confirmButtonText = confirmButtonText;
		this._cancelButtonText = cancelButtonText;
	}

	/**
	 * Renders the title, the text and the confirm and cancel buttons.
	 */
	onOpen() {
		const { contentEl } = this;

		contentEl.createEl(
			'h2',
			{ text: this._title }
		);
		contentEl.createEl(
			'p',
			{ text: this._text }
		);

		new Setting(contentEl)
			.addButton((component) => {
				component.setButtonText(this._confirmButtonText);
				component.setClass('mod-warning');

				component.onClick(() => {
					this._onConfirm();
					this.close();
				});
			})
			.addButton((component) => {
				component.setButtonText(this._cancelButtonText);
				component.onClick(() => {
					this.close();
				});
			});
	}

	/**
	 * Empties the modal.
	 */
	onClose() {
		const { contentEl } = this;
		contentEl.empty();
	}
}

export default ConfirmModal;