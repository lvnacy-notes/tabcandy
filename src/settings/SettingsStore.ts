/** @file A typed store for the plugin settings, with persistence and subscriptions. */
import { TabCandySettings } from '../types';

/** Called with the settings after each update. */
type Subscriber = (settings: TabCandySettings) => void;

/** Holds the settings: reads, merged updates with persistence, and subscriptions. */
export default class SettingsStore {
	private value: TabCandySettings;
	private readonly subscribers = new Set<Subscriber>();
	private readonly persist: (settings: TabCandySettings) => Promise<void>;

	/**
	 * Creates the store.
	 *
	 * @param initial - The initial settings.
	 * @param persist - Saves the settings.
	 */
	constructor(
		initial: TabCandySettings,
		persist: (settings: TabCandySettings) => Promise<void>
	) {
		this.value = initial;
		this.persist = persist;
	}

	/**
	 * Gets the current settings.
	 *
	 * @returns The settings.
	 */
	get(): TabCandySettings {
		return this.value;
	}

	/**
	 * Merges a partial update into the settings, persists the result and notifies the subscribers. Fields in the patch replace the current ones, never mutate them.
	 *
	 * @param patch - The fields to change.
	 */
	async update(patch: Partial<TabCandySettings>): Promise<void> {
		this.value = {
			...this.value,
			...patch
		};
		await this.persist(this.value);
		this.subscribers.forEach((subscriber) => subscriber(this.value));
	}

	/**
	 * Subscribes to settings changes.
	 *
	 * @param subscriber - Called with the settings after each update.
	 * @returns Removes the subscriber.
	 */
	subscribe(subscriber: Subscriber): () => void {
		this.subscribers.add(subscriber);
		return () => {
			this.subscribers.delete(subscriber);
		};
	}
}
