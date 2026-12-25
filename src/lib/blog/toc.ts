export type TocHeadingInput = { id: string; text: string; level: 2 | 3 };
export type TocHeading = TocHeadingInput & { number?: string };

export function isTerminalHeading(text: string) {
	return /^(references|appendix)$/i.test(text.trim());
}

export function numberHeadings(headings: TocHeadingInput[]): TocHeading[] {
	let number = 0;
	return headings.map((heading) => {
		if (isTerminalHeading(heading.text)) return { ...heading };
		return { ...heading, number: String(++number).padStart(2, '0') };
	});
}

/**
 * The height in the window that decides which part is being read: the last heading above it. It waits
 * near the top and sinks as the end of the page comes near, so that short last parts get their turn.
 */
export function readingLine(viewHeight: number, scrolled: number, furthest: number) {
	const resting = viewHeight * 0.24;
	const span = Math.min(furthest, viewHeight * 0.76);
	if (span <= 1) return resting;
	const left = Math.max(0, furthest - scrolled);
	return resting + viewHeight * 0.76 * (1 - Math.min(1, left / span));
}
