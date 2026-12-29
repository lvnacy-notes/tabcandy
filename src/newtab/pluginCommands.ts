/** @file Runs and lists Obsidian commands through the app's private command and plugin registries. */
import {
	App,
	Notice
} from 'obsidian';
import { SearchProvider } from '../types';

/** The `App` with the private `commands`, `plugins` and `internalPlugins` registries. */
interface AppWithPrivateRegistries extends App {
	commands: {
		commands: Record<string, RegisteredCommand | undefined>;
		executeCommandById(id: string): boolean;
	};
	plugins: { plugins: Record<string, unknown>; };
	internalPlugins: { plugins: Record<string, { enabled?: boolean } | undefined>; };
}

/** An entry in Obsidian's private command registry. */
interface RegisteredCommand {
	id: string;
	name: string;
}

/**
 * Views the app as one with its private registries.
 *
 * @param app - The Obsidian app.
 * @returns The same app, typed with the private registries.
 */
const withPrivateRegistries = (app: App): AppWithPrivateRegistries =>
	app as AppWithPrivateRegistries;

/**
 * Tests whether a community or core plugin is enabled. A missing or malformed registry counts as not enabled.
 *
 * @param app - The Obsidian app.
 * @param pluginId - Id of the plugin.
 * @returns True when the plugin is enabled.
 */
const isPluginEnabled = (app: App, pluginId: string): boolean => {
	const {
		plugins,
		internalPlugins
	} = withPrivateRegistries(app);

	return Boolean(plugins?.plugins?.[pluginId] ??
			internalPlugins?.plugins?.[pluginId]?.enabled);
};

/**
 * Executes a command by its `pluginId:command` id when the owning plugin is enabled. Shows a notice when the plugin is not enabled or the command cannot run.
 *
 * @param app - The Obsidian app.
 * @param command - Id of the command.
 */
export function executeEnabledPluginCommand(app: App, command: string): void {
	const pluginID = command.split(':')[0];

	if (!isPluginEnabled(
		app,
		pluginID
	)) {
		new Notice(`Plugin ${pluginID} is not enabled. Please enable it in the settings.`);
		return;
	}

	try {
		const executed =
			withPrivateRegistries(app).commands.executeCommandById(command);
		if (!executed) {
			new Notice(`Could not run the "${command}" command.`);
		}
	} catch {
		new Notice(`Could not run the "${command}" command.`);
	}
}

/**
 * Lists the commands registered by the given plugins as search providers. Returns an empty list when the command registry is missing or malformed.
 *
 * @param app - The Obsidian app.
 * @param allowedPluginIds - Ids of the plugins whose commands are listed.
 * @returns The providers.
 */
export function listSearchProviderCommands(
	app: App,
	allowedPluginIds: string[]
): SearchProvider[] {
	const commands = withPrivateRegistries(app).commands?.commands;

	if (!commands || typeof commands !== 'object') {return [];}

	return Object.entries(commands)
		.filter(([commandId]) =>
			allowedPluginIds.includes(commandId.split(':')[0]))
		.map(([
			commandId,
			command
		]) => ({
			command: commandId,
			display: command?.name ?? commandId,
		}));
}