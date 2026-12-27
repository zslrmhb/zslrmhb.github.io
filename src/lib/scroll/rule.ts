import { noise } from './math';
import { hand, outline } from './pen';

/** A line across a page, `width` wide in a box 20 high. */
export function ruleAcross(width: number, turn = 0) {
	const steps = Math.max(1, Math.ceil(width / 70));
	const path = Array.from({ length: steps + 1 }, (_, i) => [
		Math.min(width - 3, 2 + i * 70),
		9 + noise(i * 0.7 + turn * 3) * 2
	]).flat();
	return outline(hand(path, { width: 1.2, jitter: 0.8, step: 7, dry: 0.6 }));
}

/** Four lines around a box; the corners overshoot a little, as they do. */
export function frameAround(width: number, height: number) {
	const out = 9;
	const [right, bottom] = [width + out, height + out];
	return [
		[-out - 7, -out + 1, width / 2, -out - 1, right + 5, -out],
		[right, -out - 6, right + 1, height / 2, right - 1, bottom + 6],
		[right + 6, bottom, width / 2, bottom + 1, -out - 5, bottom - 1],
		[-out, bottom + 5, -out - 1, height / 2, -out, -out - 7]
	]
		.map((side) => outline(hand(side, { width: 1, jitter: 1, step: 7, dry: 0.4 })))
		.join('');
}
