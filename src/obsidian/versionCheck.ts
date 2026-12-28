/** @file Checks GitHub for a newer published plugin version. */
import {
	Notice,
	requestUrl
} from 'obsidian';
import withTimeout from '../utils/withTimeout';

/** Milliseconds to wait for a manifest request. */
const REQUEST_TIMEOUT_MS = 8000;

/** The stable channel's `package.json`. */
const STABLE_MANIFEST_URL =
	'https://raw.githubusercontent.com/lvnacy-notes/tabcandy/main/package.json';
/** The beta channel's `package.json`. */
const BETA_MANIFEST_URL =
	'https://raw.githubusercontent.com/lvnacy-notes/tabcandy/beta/package.json';

/**
 * Reads the `version` field of fetched `package.json` data without trusting its shape.
 *
 * @param data - The parsed response body.
 * @returns The version, or undefined when the data has none.
 */
const readVersionField = (data: unknown): string | undefined => {
	if (data &&
		typeof data === 'object' &&
		'version' in data &&
		typeof data.version === 'string') {
		return data.version;
	}

	return undefined;
};

/**
 * Fetches the `version` field of the `package.json` at a URL.
 *
 * @param url - URL of the file.
 * @returns The version, or undefined on a network failure, a non-200 response, a timeout or an unexpected shape.
 */
const fetchPublishedVersion = async (url: string): Promise<string | undefined> => {
	try {
		const response = await withTimeout(
			requestUrl({
				url,
				throw: false
			}),
			REQUEST_TIMEOUT_MS
		);

		if (response.status !== 200) {
			return undefined;
		}

		return readVersionField(await response.json);
	} catch {
		return undefined;
	}
};

/**
 * Shows a notice when the channel the running version belongs to (beta or stable) has a different published version. Never throws. Reads the version from `process.env.PLUGIN_VERSION`, inlined at build time.
 */
export async function checkForPluginUpdates(): Promise<void> {
	const localVersion = process.env.PLUGIN_VERSION;

	const [
		stableVersion,
		betaVersion
	] = await Promise.all([
		fetchPublishedVersion(STABLE_MANIFEST_URL),
		fetchPublishedVersion(BETA_MANIFEST_URL),
	]);

	if (localVersion?.includes('beta')) {
		if (betaVersion && localVersion !== betaVersion) {
			new Notice('There is a beta update available for the Tab Candy plugin. Please update to to the latest version to get the latest features!');
		}
	} else if (stableVersion && localVersion !== stableVersion) {
		new Notice('There is an update available for the Tab Candy plugin. Please update to to the latest version to get the latest features!');
	}
}