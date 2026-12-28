/** @file Debounces a function. */

/**
 * Wraps a function so that calls within `waitMs` of each other collapse into one call, made `waitMs` after the last.
 *
 * @param fn - The function to debounce.
 * @param waitMs - Milliseconds of quiet before `fn` is called.
 * @returns The debounced function, called with the arguments of the last call.
 */
export default function debounce<Args extends unknown[]>(
	fn: (...args: Args) => void,
	waitMs: number
): (...args: Args) => void {
	let timeoutId: number | undefined;

	return (...args: Args) => {
		if (timeoutId !== undefined) {
			window.clearTimeout(timeoutId);
		}
		timeoutId = window.setTimeout(
			() => fn(...args),
			waitMs
		);
	};
}
