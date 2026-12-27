import { clamp, noise } from './math';
import { hand, type Path, type Stroke } from './pen';

type HandOptions = Parameters<typeof hand>[1];

/**
 * Part of the one long line. `from` and `to` say how far along the scroll the pen is when this part
 * begins and when it is finished.
 */
export type LineStroke = {
	kind: 'stroke';
	stroke: Stroke;
	from: number;
	to: number;
	alpha: number;
};
export type LineDot = { kind: 'dot'; x: number; y: number; radius: number; from: number };

/** Everything the pen draws on the scroll itself, from the shore to the skylight. */
export class Line {
	parts: (LineStroke | LineDot)[] = [];
	/** The height the line runs at. */
	readonly y: number;

	constructor(y: number) {
		this.y = y;
	}

	add(
		path: Path,
		from: number,
		to: number,
		{ alpha = 1, ...options }: HandOptions & { alpha?: number } = {}
	) {
		this.parts.push({ kind: 'stroke', stroke: hand(path, options), from, to, alpha });
	}

	dot(x: number, y: number, radius: number, from: number) {
		this.parts.push({ kind: 'dot', x, y, radius, from });
	}

	/** A quiet stretch: level, with a breath in it. */
	flat(from: number, to: number) {
		if (to - from < 6) return;
		const path: Path = [from, this.y];
		for (let x = from + 60; x < to - 30; x += 60) path.push(x, this.y + noise(x * 0.006) * 1.6);
		path.push(to, this.y);
		// The longer it runs, the less ink is left in the brush
		const dry = clamp((to - from) / 900, 0.1, 0.75);
		this.add(path, from, to, { width: 1.35, taper: false, jitter: 0.7, dry });
	}
}

/** Where the line does something other than run level, and what it does there. */
export type Stop = { from: number; to: number; draw: (line: Line) => void };
