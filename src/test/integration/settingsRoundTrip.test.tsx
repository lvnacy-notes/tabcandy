/** @file Integration test: a saved setting reloads into a freshly rendered view. */
import {
	App as ObsidianApp,
	WorkspaceLeaf
} from 'obsidian';
import { act } from 'react';
import {
	afterEach,
	describe,
	expect,
	it,
	vi
} from 'vitest';
import {
	cleanup,
	render,
	screen
} from '@testing-library/react';
import {
	createConfiguredApp,
	withEmptyPrivateRegistries
} from '../fakes';
import ReactApp from '../../app/App';
import SettingsStore from '../../settings/SettingsStore';
import { normalizeSettings } from '../../settings/normalizeSettings';
import { TabCandySettings } from '../../types';

(window as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Builds an in-memory stand-in for `data.json`: loads through `normalizeSettings` and saves what it is given.
 *
 * @param initial - The data on disk at the start.
 * @returns The `load` and `save` functions.
 */
function buildFakeDisk(initial: TabCandySettings) {
	let onDisk: unknown = initial;

	return {
		load: (): Promise<TabCandySettings> => Promise.resolve(normalizeSettings(onDisk)),
		save: (settings: TabCandySettings): Promise<void> => {
			onDisk = settings;
			return Promise.resolve();
		},
	};
}

/**
 * Builds a fake app with empty private registries.
 *
 * @returns The app.
 */
function buildApp(): ObsidianApp {
	return withEmptyPrivateRegistries(createConfiguredApp({ files: {} }));
}

/**
 * Creates a leaf in the app.
 *
 * @param app - The fake app.
 * @returns The leaf.
 */
function buildLeaf(app: ObsidianApp): WorkspaceLeaf {
	return app.workspace.getLeaf(true);
}

describe('settings save -> reload -> render round trip', () => {
	afterEach(() => {
		cleanup();
		vi.restoreAllMocks();
	});

	it('renders a freshly loaded store reflecting a value saved by an earlier one', async () => {
		const app = buildApp();
		const disk = buildFakeDisk(normalizeSettings({}));
		const firstRunStore = new SettingsStore(
			await disk.load(),
			disk.save
		);

		await act(async () => {
			await firstRunStore.update({ greetingText: 'Ahoy, Sailor!' });
		});

		const reloadedStore = new SettingsStore(
			await disk.load(),
			disk.save
		);
		render(<ReactApp app = { app } settingsStore = { reloadedStore } leaf = { buildLeaf(app) } />);

		expect(screen.getByText(/Ahoy, Sailor!/)).not.toBeNull();
	});

	it('re-renders live when the same store is updated after mount', async () => {
		const app = buildApp();
		const disk = buildFakeDisk(normalizeSettings({}));
		const settingsStore = new SettingsStore(
			await disk.load(),
			disk.save
		);
		render(<ReactApp app = { app } settingsStore = { settingsStore } leaf = { buildLeaf(app) } />);
		expect(screen.queryByText(/Ahoy, Sailor!/)).toBeNull();

		await act(async () => {
			await settingsStore.update({ greetingText: 'Ahoy, Sailor!' });
		});

		expect(screen.getByText(/Ahoy, Sailor!/)).not.toBeNull();
	});

	it('persists the change to disk as part of the same round trip', async () => {
		const app = buildApp();
		const disk = buildFakeDisk(normalizeSettings({}));
		const settingsStore = new SettingsStore(
			await disk.load(),
			disk.save
		);
		render(<ReactApp app = { app } settingsStore = { settingsStore } leaf = { buildLeaf(app) } />);

		await act(async () => {
			await settingsStore.update({ greetingText: 'Ahoy, Sailor!' });
		});
		const reloaded = await disk.load();

		expect(reloaded.greetingText).toBe('Ahoy, Sailor!');
	});

	it('removes a rendered section when the setting toggling it off is saved and reloaded', async () => {
		const app = buildApp();
		const disk = buildFakeDisk(normalizeSettings({}));
		const firstRunStore = new SettingsStore(
			await disk.load(),
			disk.save
		);
		render(<ReactApp app = { app } settingsStore = { firstRunStore } leaf = { buildLeaf(app) } />);
		expect(document.querySelector('.tabcandy-time')).not.toBeNull();

		await act(async () => {
			await firstRunStore.update({ showTime: false });
		});
		cleanup();

		const reloadedStore = new SettingsStore(
			await disk.load(),
			disk.save
		);
		render(<ReactApp app = { app } settingsStore = { reloadedStore } leaf = { buildLeaf(app) } />);

		expect(document.querySelector('.tabcandy-time')).toBeNull();
	});
});
