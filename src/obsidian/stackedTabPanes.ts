/** @file Widens stacked tab panes through a body class driven by a setting. */
import SettingsStore from '../settings/SettingsStore';

/** Body class that makes stacked panes fill the available width. */
export const WIDEN_STACKED_PANES_CLASS = 'tabcandy-widen-stacked-panes';

/**
 * Keeps the widen-stacked-panes class on `document.body` in sync with `widenStackedTabPanes`: present while it is on, absent while it is off. Applies to the main window only.
 *
 * @param settingsStore - Store holding the settings.
 * @param register - Receives the cleanup that unsubscribes and removes the class.
 */
export function registerStackedTabPanes(
	settingsStore: SettingsStore,
	register: (cleanup: () => void) => void
): void {
	/**
	 * Sets the class.
	 *
	 * @param enabled - Whether the class is present.
	 */
	const apply = (enabled: boolean): void => {
		document.body.toggleClass(
			WIDEN_STACKED_PANES_CLASS,
			enabled
		);
	};

	apply(settingsStore.get().widenStackedTabPanes);
	const unsubscribe = settingsStore.subscribe((settings) => apply(settings.widenStackedTabPanes));

	register(() => {
		unsubscribe();
		document.body.removeClass(WIDEN_STACKED_PANES_CLASS);
	});
}