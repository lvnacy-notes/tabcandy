/** @file Bounds how long a promise may take. */

/**
 * Races a promise against a timeout.
 *
 * @param promise - The promise to wait for.
 * @param timeoutMs - Milliseconds to wait before rejecting.
 * @returns The promise's value, or a rejection when it doesn't settle within `timeoutMs`.
 */
export default function withTimeout<T>(
	promise: Promise<T>,
	timeoutMs: number
): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const timer = window.setTimeout(
			() => { reject(new Error(`Timed out after ${timeoutMs}ms`)); },
			timeoutMs
		);

		promise.then(
			(value) => {
				window.clearTimeout(timer);
				resolve(value);
			},
			(error: unknown) => {
				window.clearTimeout(timer);
				reject(error instanceof Error ? error : new Error(String(error)));
			}
		);
	});
}
