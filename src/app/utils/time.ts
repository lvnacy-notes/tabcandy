/** @file Formats the time and the time-of-day greeting shown on the new tab. */
import { TIME_FORMAT } from '../../types';

/**
 * Formats the current time as `H:mm` in 12-hour format or `HH:mm` in 24-hour format.
 *
 * @param timeFormat - The clock format.
 * @returns The formatted time.
 */
export const getTime = (timeFormat: TIME_FORMAT) => {
	const today = new Date();
	let hours;
	if (timeFormat === TIME_FORMAT.TWELVE_HOUR) {
		hours =
			today.getHours() > 12
				? today.getHours() - 12
				: today.getHours() === 0
					? 12
					: today.getHours();
	} else {
		hours = today.getHours().toString().padStart(
			2,
			'0'
		);
	}

	const minutes = today.getMinutes().toString().padStart(
		2,
		'0'
	);

	return `${hours}:${minutes}`;
};

/**
 * Gets the greeting for the current hour: evening from 18:00 to 04:59, afternoon from 12:00, otherwise morning.
 *
 * @returns The greeting, such as "Good morning".
 */
export const getTimeOfDayGreeting = () => {
	const hours = new Date().getHours();

	if (hours >= 18 || hours < 5) {
		return 'Good evening';
	} else if (hours >= 12) {
		return 'Good afternoon';
	} else {
		return 'Good morning';
	}
};
