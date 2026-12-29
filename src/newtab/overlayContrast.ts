/** @file Computes an overlay text color from a background image's dominant color, adjusted for contrast. */
import type {
	OverlayContrastCache,
	OverlayContrastCacheEntry,
	OverlayContrastResult
} from '../types';

/** A color in RGB, each channel 0-255. */
interface RGB {
	r: number;
	g: number;
	b: number;
}

/** A color in HSL, each channel 0-1. */
interface HSL {
	h: number;
	s: number;
	l: number;
}

/** Side length of the square the image is downsampled to before sampling. */
const SAMPLE_SIZE = 32;

/** Width of the buckets the RGB channels are grouped into for the dominant-color histogram. */
const QUANTIZE_BUCKET = 32;

/** Saturation below which a pixel counts at `LOW_SATURATION_WEIGHT` instead of its own saturation. */
const SATURATION_FLOOR = 0.15;
/** Weight of a pixel below `SATURATION_FLOOR`. */
const LOW_SATURATION_WEIGHT = 0.1;

/** Dominant and overlay color when no Canvas 2D context is available. */
export const DEFAULT_OVERLAY_COLOR = '#dadada';

/** Perceived brightness (0-255) at which the contrast direction flips: darken above it, lighten below it. */
const CONTRAST_MID_BRIGHTNESS = 128;

/** Perceived-brightness distance (0-255) the adjusted color needs from the background's average to count as legible. */
const CONTRAST_MARGIN = 110;

/** Lowest lightness the adjustment moves to. */
const L_MIN = 0.1;
/** Highest lightness the adjustment moves to. */
const L_MAX = 0.9;
/** Lightness change per adjustment step. */
const L_STEP = 0.05;
/** Most steps the adjustment takes to cross the lightness range. */
const MAX_ADJUST_STEPS = Math.ceil((L_MAX - L_MIN) / L_STEP) + 1;

/** Light overlay color, used on a dark background when no legible adjusted color is found. */
const LEGIBILITY_FLOOR_LIGHT = '#dadada';
/** Dark overlay color, used on a bright background when no legible adjusted color is found. */
const LEGIBILITY_FLOOR_DARK = '#1a1a1a';

/**
 * Limits a number to a range.
 *
 * @param value - The number.
 * @param min - Lower bound.
 * @param max - Upper bound.
 * @returns `value`, or the nearest bound when it is outside the range.
 */
function clamp(value: number, min: number, max: number): number {
	return Math.min(
		max,
		Math.max(
			min,
			value
		)
	);
}

/**
 * Computes perceived brightness as 0.299R + 0.587G + 0.114B.
 *
 * @param r - Red, 0-255.
 * @param g - Green, 0-255.
 * @param b - Blue, 0-255.
 * @returns The brightness, 0-255.
 */
function perceivedBrightness(r: number, g: number, b: number): number {
	return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Converts RGB to HSL.
 *
 * @param r - Red, 0-255.
 * @param g - Green, 0-255.
 * @param b - Blue, 0-255.
 * @returns The color, each channel 0-1.
 */
export function rgbToHsl(r: number, g: number, b: number): HSL {
	const rNorm = r / 255;
	const gNorm = g / 255;
	const bNorm = b / 255;
	const max = Math.max(
		rNorm,
		gNorm,
		bNorm
	);
	const min = Math.min(
		rNorm,
		gNorm,
		bNorm
	);
	const l = (max + min) / 2;

	if (max === min) {
		return {
			h: 0,
			s: 0,
			l
		};
	}

	const d = max - min;
	const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

	let h: number;
	switch (max) {
		case rNorm:
			h = (gNorm - bNorm) / d + (gNorm < bNorm ? 6 : 0);
			break;
		case gNorm:
			h = (bNorm - rNorm) / d + 2;
			break;
		default:
			h = (rNorm - gNorm) / d + 4;
			break;
	}

	return {
		h: h / 6,
		s,
		l
	};
}

/**
 * Converts HSL to RGB. The inverse of `rgbToHsl`.
 *
 * @param h - Hue, 0-1.
 * @param s - Saturation, 0-1.
 * @param l - Lightness, 0-1.
 * @returns The color, each channel a rounded 0-255.
 */
export function hslToRgb(h: number, s: number, l: number): RGB {
	if (s === 0) {
		const value = Math.round(l * 255);
		return {
			r: value,
			g: value,
			b: value
		};
	}

	/**
	 * Converts one hue offset to a channel value.
	 *
	 * @param p - Lower chroma bound.
	 * @param q - Upper chroma bound.
	 * @param t - Hue offset.
	 * @returns The channel, 0-1.
	 */
	const hue2rgb = (p: number, q: number, t: number): number => {
		let tNorm = t;
		if (tNorm < 0) {tNorm += 1;}
		if (tNorm > 1) {tNorm -= 1;}
		if (tNorm < 1 / 6) {return p + (q - p) * 6 * tNorm;}
		if (tNorm < 1 / 2) {return q;}
		if (tNorm < 2 / 3) {return p + (q - p) * (2 / 3 - tNorm) * 6;}
		return p;
	};

	const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
	const p = 2 * l - q;

	return {
		r: Math.round(hue2rgb(
			p,
			q,
			h + 1 / 3
		) * 255),
		g: Math.round(hue2rgb(
			p,
			q,
			h
		) * 255),
		b: Math.round(hue2rgb(
			p,
			q,
			h - 1 / 3
		) * 255),
	};
}

/**
 * Formats RGB as a `#rrggbb` string. Channels are rounded and limited to 0-255.
 *
 * @param r - Red.
 * @param g - Green.
 * @param b - Blue.
 * @returns The hex string.
 */
export function rgbToHex(r: number, g: number, b: number): string {
	/**
	 * Formats one channel as two hex digits.
	 *
	 * @param value - The channel.
	 * @returns The digits.
	 */
	const channel = (value: number) =>
		Math.round(clamp(
			value,
			0,
			255
		)).toString(16).padStart(2, '0');
	return `#${channel(r)}${channel(g)}${channel(b)}`;
}

/**
 * Groups sampled pixels into a saturation-weighted color histogram. Returns the average color of the heaviest bucket and the average perceived brightness of every pixel. An empty `data` yields `#dadada` and brightness 0.
 *
 * @param data - RGBA pixel data, four entries per pixel, as `getImageData().data` returns it.
 * @returns The dominant color and the average brightness.
 */
export function computeDominantColorAndBrightness(data: Uint8ClampedArray | number[]): {
	dominant: RGB;
	averageBrightness: number
} {
	interface Bucket {
		weight: number;
		r: number;
		g: number;
		b: number;
		count: number;
	}

	const buckets = new Map<string, Bucket>();
	let brightnessTotal = 0;
	const pixelCount = data.length / 4;

	for (let i = 0; i < data.length; i += 4) {
		const r = data[i];
		const g = data[i + 1];
		const b = data[i + 2];

		brightnessTotal += perceivedBrightness(
			r,
			g,
			b
		);

		const { s } = rgbToHsl(
			r,
			g,
			b
		);
		const weight = s < SATURATION_FLOOR ? LOW_SATURATION_WEIGHT : s;

		const key = [
			r,
			g,
			b
		]
			.map((channel) => Math.round(channel / QUANTIZE_BUCKET))
			.join(',');

		const bucket = buckets.get(key) ?? {
			weight: 0,
			r: 0,
			g: 0,
			b: 0,
			count: 0
		};
		bucket.weight += weight;
		bucket.r += r;
		bucket.g += g;
		bucket.b += b;
		bucket.count += 1;
		buckets.set(
			key,
			bucket
		);
	}

	let dominant: RGB = {
		r: 218,
		g: 218,
		b: 218
	};
	let bestWeight = -1;

	for (const bucket of buckets.values()) {
		if (bucket.weight > bestWeight) {
			bestWeight = bucket.weight;
			dominant = {
				r: bucket.r / bucket.count,
				g: bucket.g / bucket.count,
				b: bucket.b / bucket.count,
			};
		}
	}

	return {
		dominant,
		averageBrightness: pixelCount > 0 ? brightnessTotal / pixelCount : 0,
	};
}

/**
 * Moves a color's lightness away from the background's brightness until its perceived brightness clears `CONTRAST_MARGIN`, keeping hue and saturation. Returns a flat light or dark overlay color when the lightness range is exhausted first.
 *
 * @param dominant - The color to adjust.
 * @param averageBrightness - Average perceived brightness of the background, 0-255.
 * @returns The adjusted color as a hex string.
 */
export function adjustForContrast(dominant: RGB, averageBrightness: number): string {
	const {
		h,
		s,
		l
	} = rgbToHsl(
		dominant.r,
		dominant.g,
		dominant.b
	);
	const darken = averageBrightness >= CONTRAST_MID_BRIGHTNESS;
	const step = darken ? -L_STEP : L_STEP;

	let currentL = clamp(
		l,
		L_MIN,
		L_MAX
	);

	for (let i = 0; i <= MAX_ADJUST_STEPS; i++) {
		const {
			r,
			g,
			b
		} = hslToRgb(
			h,
			s,
			currentL
		);
		const brightness = perceivedBrightness(
			r,
			g,
			b
		);

		if (Math.abs(brightness - averageBrightness) >= CONTRAST_MARGIN) {
			return rgbToHex(
				r,
				g,
				b
			);
		}

		const nextL = clamp(
			currentL + step,
			L_MIN,
			L_MAX
		);
		if (nextL === currentL) {
			break;
		}
		currentL = nextL;
	}

	return darken ? LEGIBILITY_FLOOR_DARK : LEGIBILITY_FLOOR_LIGHT;
}

/**
 * Computes the dominant color and overlay text color from raw pixel data, without Canvas or Image.
 *
 * @param data - RGBA pixel data, four entries per pixel.
 * @returns The dominant color and the contrast-adjusted overlay text color.
 */
export function computeOverlayContrastFromPixelData(data: Uint8ClampedArray | number[]): OverlayContrastResult {
	const {
		dominant,
		averageBrightness
	} = computeDominantColorAndBrightness(data);
	return {
		dominantColor: rgbToHex(
			dominant.r,
			dominant.g,
			dominant.b
		),
		overlayTextColor: adjustForContrast(
			dominant,
			averageBrightness
		),
	};
}

/**
 * Loads an image.
 *
 * @param url - URL of the image.
 * @returns The loaded image.
 * @throws When the image fails to load.
 */
function loadImage(url: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.onload = () => resolve(img);
		img.onerror = () =>
			reject(new Error(`Tab Candy: failed to load image for overlay contrast: ${url}`));
		img.src = url;
	});
}

/**
 * Samples an image downsampled onto an offscreen canvas and computes its dominant color and overlay text color. Returns the default color for both when no Canvas 2D context exists or the image cannot be loaded or read.
 *
 * @param imageUrl - URL of the image.
 * @returns The dominant color and the overlay text color.
 */
export async function computeOverlayContrast(imageUrl: string): Promise<OverlayContrastResult> {
	const canvas = createFragment().createEl('canvas');
	canvas.width = SAMPLE_SIZE;
	canvas.height = SAMPLE_SIZE;
	const ctx = canvas.getContext('2d');

	if (!ctx) {
		return {
			dominantColor: DEFAULT_OVERLAY_COLOR,
			overlayTextColor: DEFAULT_OVERLAY_COLOR
		};
	}

	try {
		const img = await loadImage(imageUrl);
		ctx.drawImage(
			img,
			0,
			0,
			SAMPLE_SIZE,
			SAMPLE_SIZE
		);
		const { data } = ctx.getImageData(
			0,
			0,
			SAMPLE_SIZE,
			SAMPLE_SIZE
		);

		return computeOverlayContrastFromPixelData(data);
	} catch (error) {
		console.warn(
			`Tab Candy: overlay contrast failed for ${imageUrl}`,
			error
		);
		return {
			dominantColor: DEFAULT_OVERLAY_COLOR,
			overlayTextColor: DEFAULT_OVERLAY_COLOR
		};
	}
}

/**
 * Looks up the cache entry for a file whose modified time matches.
 *
 * @param cache - The overlay contrast cache.
 * @param path - Vault-relative path of the file.
 * @param mtime - The file's current modified time.
 * @returns The entry, or null when there is none or its modified time differs.
 */
export function getFreshCacheEntry(
	cache: OverlayContrastCache,
	path: string,
	mtime: number
): OverlayContrastCacheEntry | null {
	const entry = cache[path];
	return entry?.mtime === mtime ? entry : null;
}