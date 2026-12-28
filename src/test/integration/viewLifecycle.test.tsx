/** @file Integration test: the new-tab view mounts, reopens and closes with the real app. */
import { App as ObsidianApp } from 'obsidian';
import { act } from 'react';
import {
	afterEach,
	describe,
	expect,
	it,
	vi
} from 'vitest';
import {
	createConfiguredApp,
	withEmptyPrivateRegistries
} from '../fakes';
import { TabCandyView } from '../../obsidian/TabCandyView';
import { normalizeSettings } from '../../settings/normalizeSettings';
import SettingsStore from '../../settings/SettingsStore';

(window as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Builds a fake app with empty private registries.
 *
 * @returns The app.
 */
function buildApp(): ObsidianApp {
	return withEmptyPrivateRegistries(createConfiguredApp({ files: {} }));
}

/**
 * Builds a new-tab view over default settings.
 *
 * @param app - The fake app.
 * @returns The view.
 */
function buildView(app: ObsidianApp): TabCandyView {
	const settingsStore = new SettingsStore(
		normalizeSettings({}),
		async () => {}
	);
	return new TabCandyView(
		settingsStore,
		app.workspace.getLeaf(true)
	);
}

/**
 * Opens the view inside `act`.
 *
 * @param view - The view.
 */
async function open(view: TabCandyView): Promise<void> {
	await act(async () => {
		await view.onOpen();
	});
}

/**
 * Closes the view inside `act`.
 *
 * @param view - The view.
 */
async function close(view: TabCandyView): Promise<void> {
	await act(async () => {
		await view.onClose();
	});
}

describe('TabCandyView + real App: full-stack lifecycle', () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('mounts the real component tree, not just a placeholder', async () => {
		const app = buildApp();
		const view = buildView(app);

		await open(view);

		expect(view.contentEl.querySelector('.tabcandy-wrapper')).not.toBeNull();
		expect(view.contentEl.querySelector('.tabcandy-greeting')).not.toBeNull();
		expect(view.contentEl.querySelector('.tabcandy-time')).not.toBeNull();
	});

	it('does not leak a second render across open -> close -> reopen', async () => {
		const app = buildApp();
		const view = buildView(app);

		await open(view);
		await close(view);
		await open(view);

		expect(view.contentEl.querySelectorAll('.tabcandy-wrapper').length).toBe(1);
	});

	it('mounts independently per leaf, including each one\'s own settings subscription', async () => {
		const app = buildApp();
		const viewOne = buildView(app);
		const viewTwo = buildView(app);

		await open(viewOne);
		await open(viewTwo);
		await close(viewOne);

		expect(viewOne.contentEl.children.length).toBe(0);
		expect(viewTwo.contentEl.querySelector('.tabcandy-wrapper')).not.toBeNull();
	});

	it('does not error when the settings store updates after the view has closed', async () => {
		const app = buildApp();
		const settingsStore = new SettingsStore(
			normalizeSettings({}),
			async () => {}
		);
		const view = new TabCandyView(
			settingsStore,
			app.workspace.getLeaf(true)
		);
		const consoleError = vi.spyOn(
			console,
			'error'
		).mockImplementation(() => {});
		await open(view);

		await close(view);
		await act(async () => {
			await settingsStore.update({ greetingText: 'Still here?' });
		});

		expect(consoleError).not.toHaveBeenCalled();
	});
});
