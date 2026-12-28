/** @file Modal that edits the custom quotes and exports or imports them as a note. */
import {
	Modal,
	Notice,
	Setting,
	TFile
} from 'obsidian';
import ChooseFolderModal from './ChooseFolderModal';
import ChooseMarkdownFileModal from './ChooseMarkdownFileModal';
import ConfirmModal from './ConfirmModal';
import TabCandyPlugin from '../../main';
import {
	parseQuoteBlockquotes,
	serializeQuotesAsBlockquotes,
} from '../newtab/quotes';
import { CustomQuote } from '../types';

/** Name of the file Export writes, inside the chosen folder. */
const EXPORT_FILE_NAME = 'Tab Candy Quotes.md';

/** Edits the custom quotes, and exports them to or imports them from a note. Changes are kept only when Save is clicked. */
export default class CustomQuotesModal extends Modal {
	_onSave: (customQuotes: CustomQuote[]) => void;
	_plugin: TabCandyPlugin;
	_customQuotes: CustomQuote[];

	/**
	 * Creates the modal over a copy of the custom quotes.
	 *
	 * @param plugin - The plugin.
	 * @param onSave - Called with the edited quotes when Save is clicked.
	 */
	constructor(
		plugin: TabCandyPlugin,
		onSave: (customQuotes: CustomQuote[]) => void
	) {
		super(plugin.app);
		this._plugin = plugin;
		this._onSave = onSave;
		this._customQuotes = JSON.parse(JSON.stringify(this._plugin.settings.customQuotes)) as CustomQuote[];
	}

	/**
	 * Renders the quote list.
	 */
	onOpen() {
		this.display();
	}

	/**
	 * Empties the modal.
	 */
	onClose() {
		const { contentEl } = this;
		contentEl.empty();
	}

	/**
	 * Renders the quote table, its buttons and the import and export controls.
	 */
	display(): void {
		const { contentEl } = this;

		contentEl.empty();

		contentEl.createEl(
			'h2',
			{ text: 'Custom quotes' }
		);

		const table = contentEl.createEl(
			'table',
			{ cls: 'tabcandy-customquotes-table' }
		);
		const thead = table.createEl('thead');
		const headerRow = thead.createEl('tr');
		headerRow.createEl('th');
		headerRow.createEl(
			'th',
			{ text: 'Text' }
		);
		headerRow.createEl(
			'th',
			{ text: 'Author' }
		);
		const tbody = table.createEl('tbody');

		this._customQuotes.forEach((customQuote, index) => {
			const tableRow = tbody.createEl('tr');

			const actionCell = tableRow.createEl('td');
			const removeButton = actionCell.createEl('button', {
				text: 'Remove',
				cls: 'mod-warning',
			});
			removeButton.addEventListener('click', () => {
				new ConfirmModal(
					this.app,
					() => {
						this._customQuotes.splice(
							index,
							1
						);
						this.display();
					},
					'Remove quote',
					`Are you sure?`,
					'Remove'
				).open();
			});

			const textCell = tableRow.createEl('td');
			const quoteTextInput = textCell.createEl(
				'textarea',
				{ text: customQuote.text, }
			);
			quoteTextInput.addEventListener('change', (e: Event) => {
				this._customQuotes[index].text = (
					e.target as HTMLTextAreaElement
				).value;
			});

			const authorCell = tableRow.createEl('td');
			const quoteAuthorInput = authorCell.createEl('input', {
				type: 'text',
				value: customQuote.author,
			});
			quoteAuthorInput.addEventListener('change', (e: Event) => {
				this._customQuotes[index].author = (
					e.target as HTMLInputElement
				).value;
			});
		});

		new Setting(contentEl).addButton((component) => {
			component.setButtonText('Add new quote').onClick(() => {
				this._customQuotes.push({
					text: '',
					author: '',
				});
				this.display();
			});
		});

		new Setting(contentEl)
			.setName('Import / export')
			.setDesc('Export writes the list above to a new markdown note, in the same blockquote format as the quotes file setting. Import reads quotes from an existing note in that format and adds them to the list above. Nothing is stored until you save.')
			.addButton((component) => {
				component.setButtonText('Export to note').onClick(() => {
					new ChooseFolderModal(this.app, (folder) => {
						void this.exportQuotes(folder.path);
					}).open();
				});
			})
			.addButton((component) => {
				component.setButtonText('Import from note').onClick(() => {
					new ChooseMarkdownFileModal(this.app, (file) => {
						void this.importQuotes(file);
					}).open();
				});
			});

		new Setting(contentEl).addButton((component) => {
			component.setButtonText('Save');

			component.setCta().onClick(() => {
				this._onSave(this._customQuotes);
				this.close();
			});
		});
	}

	/**
	 * Writes the current quote list, unsaved edits included, to `Tab Candy Quotes.md` in a folder as blockquotes. Asks before overwriting an existing note.
	 *
	 * @param folderPath - Vault-relative path of the folder; empty is the vault root.
	 */
	private async exportQuotes(folderPath: string): Promise<void> {
		const path = folderPath ? `${folderPath}/${EXPORT_FILE_NAME}` : EXPORT_FILE_NAME;
		const content = serializeQuotesAsBlockquotes(this._customQuotes);
		const existingFile = this.app.vault.getAbstractFileByPath(path);

		/** Writes the note, then shows a notice. */
		const write = async () => {
			try {
				if (existingFile instanceof TFile) {
					await this.app.vault.modify(
						existingFile,
						content
					);
				} else {
					await this.app.vault.create(
						path,
						content
					);
				}
				new Notice(`Tab Candy: exported ${this._customQuotes.length} quote(s) to "${path}".`);
			} catch (error) {
				console.error(
					'Tab Candy: failed to export quotes',
					error
				);
				new Notice(`Tab Candy: could not write to "${path}".`);
			}
		};

		if (existingFile) {
			new ConfirmModal(
				this.app,
				() => {
					void write();
				},
				'Overwrite existing file?',
				`"${path}" already exists. Overwrite it with the exported quotes?`,
				'Overwrite'
			).open();
			return;
		}

		await write();
	}

	/**
	 * Appends the quotes parsed from a note to the list. Shows a notice when the note can't be read or holds no quotes.
	 *
	 * @param file - The note.
	 */
	private async importQuotes(file: TFile): Promise<void> {
		let raw: string;
		try {
			raw = await this.app.vault.read(file);
		} catch (error) {
			console.error(
				'Tab Candy: failed to read quotes file for import',
				error
			);
			new Notice(`Tab Candy: could not read "${file.path}".`);
			return;
		}

		const parsedQuotes = parseQuoteBlockquotes(raw);

		if (parsedQuotes.length === 0) {
			new Notice(`Tab Candy: no quotes found in "${file.path}".`);
			return;
		}

		this._customQuotes.push(...parsedQuotes);
		new Notice(`Tab Candy: imported ${parsedQuotes.length} quote(s).`);
		this.display();
	}
}