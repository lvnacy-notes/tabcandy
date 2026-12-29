/** @file Runtime type guards. */
const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/**
 * Narrows a string to a member of a string enum.
 *
 * @param enumObject - The enum.
 * @param value - Value to test.
 * @returns True when `value` is one of the enum's values.
 */
export function isEnumValue<T extends Record<string, string>>(
	enumObject: T,
	value: string
): value is T[keyof T] {
	return (Object.values(enumObject)).includes(value);
}

/**
 * Narrows to a non-null, non-array object.
 *
 * @param value - Value to test.
 * @returns True when `value` is a non-null object and not an array.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Narrows to a `#rgb`, `#rrggbb` or `#rrggbbaa` hex color string.
 *
 * @param value - Value to test.
 * @returns True when `value` is a hex color string.
 */
export function isHexColor(value: unknown): value is string {
	return typeof value === 'string' && HEX_COLOR.test(value);
}