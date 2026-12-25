const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const SEASON_NAMES = ['spring', 'summer', 'autumn'] as const;

export type SeasonName = (typeof SEASON_NAMES)[number] | 'winter';

/** "Feb 2024 - March 2024" becomes "Feb – Mar 2024". A single date, or "Present", works too. */
export function formatSpan(span: string) {
	const [start, end] = span
		.split(/\s+[-–]\s+/)
		.map((part) => part.trim().replace(/^([A-Z][a-z]{2})[a-z]*(?=\s+\d{4}$)/, '$1'));
	if (!end || start === end) return start;
	const sameYear = start.slice(-4) === end.slice(-4);
	return `${sameYear ? start.slice(0, -5) : start} – ${end}`;
}

/** The last year in a span, used to group a list. */
export const yearOf = (span: string) => span.match(/\d{4}/g)?.at(-1) ?? '';

/** Sorts spans: a later end first, and something still going on before everything else. */
export function endOf(span: string) {
	const end = span.split(/\s+[-–]\s+/).at(-1) ?? '';
	if (/present|now/i.test(end)) return Infinity;
	const month = MONTHS.indexOf(end.trim().slice(0, 3));
	return Number(yearOf(end)) * 12 + Math.max(0, month);
}

/** "2026-12-14" becomes "Dec 2026". */
export const formatMonth = (date: string) =>
	`${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;

/** Which season a photo belongs to. January and February belong to the winter that began the year before. */
export function seasonOf(date: string): `${number}-${SeasonName}` {
	const year = Number(date.slice(0, 4));
	const month = Number(date.slice(5, 7));
	if (month === 12) return `${year}-winter`;
	if (month < 3) return `${year - 1}-winter`;
	return `${year}-${SEASON_NAMES[Math.floor(month / 3) - 1]}`;
}
