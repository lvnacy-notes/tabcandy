/** @file Picks a random quote from the custom quotes. */
import {
	CustomQuote,
	Quote
} from '../../types';

/**
 * Picks a random quote from the custom quotes.
 *
 * @param customQuotes - The custom quotes.
 * @returns The quote, or null when the list is empty.
 */
const getQuote = (customQuotes: CustomQuote[]): Quote | null => {
	if (customQuotes.length === 0) {return null;}

	const randomQuote =
		customQuotes[Math.floor(Math.random() * customQuotes.length)];

	return {
		content: randomQuote.text,
		author: randomQuote.author
	};
};

export default getQuote;