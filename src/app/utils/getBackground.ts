/** @file Picks the new tab's background URL for a theme. */
import { BackgroundTheme } from '../../types';

/**
 * Picks the background URL for a theme: the custom one, a random local one, or none.
 *
 * @param backgroundTheme - The selected theme.
 * @param customBackground - The custom background URL.
 * @param localBackgrounds - URLs of the local backgrounds.
 * @returns The URL, or null when the theme has no image.
 */
const getBackground = (
	backgroundTheme: BackgroundTheme,
	customBackground: string | null,
	localBackgrounds: string[]
): string | null => {
	switch (backgroundTheme) {
		case BackgroundTheme.CUSTOM:
			return customBackground;
		case BackgroundTheme.LOCAL:
			return localBackgrounds[
				Math.floor(Math.random() * localBackgrounds.length)
			];
		case BackgroundTheme.TRANSPARENT_WITH_SHADOWS:
		case BackgroundTheme.TRANSPARENT:
			return null;
		default:
			return null;
	}
};

export default getBackground;