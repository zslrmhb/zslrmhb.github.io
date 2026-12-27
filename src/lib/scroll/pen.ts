import { clamp, mix, noise, TAU } from './math.ts';

/** Flat list of coordinates: x, y, x, y… A doubled point is a corner. */
export type Path = number[];

/** One stroke of the brush: a row of points down its middle, and what the brush does at each of them. */
export type Stroke = {
	x: Float32Array;
	y: Float32Array;
	/** Which way is across the stroke, one unit long. */
	acrossX: Float32Array;
	acrossY: Float32Array;
	/** How far the brush spreads: it presses down, turns, and lifts off. */
	width: Float32Array;
	/** 0 is a brush full of ink, 1 a dry one. In between, some of its hairs leave the paper white. */
	dry: Float32Array;
	hairs: number;
	seed: number;
	count: number;
	/** Leftmost and rightmost x, used to skip strokes that are off screen. */
	left: number;
	right: number;
};

type HandOptions = {
	/** The weight of the line. The brush spreads to about twice that. */
	width?: number;
	/** Its weight at the end of the stroke, if that is another one. */
	end?: number;
	jitter?: number;
	step?: number;
	/** Whether the brush comes down and lifts off here. If not, the stroke joins its neighbours. */
	taper?: boolean;
	/** How dry the brush has run by the end of the stroke. */
	dry?: number;
};

/** What can be drawn on: a canvas, or the outline of an SVG path. */
export type Surface = Pick<CanvasPath, 'moveTo' | 'lineTo' | 'closePath'>;

export const INK_RGB = '40,50,58';
const SPREAD = 2;
/** The most it spreads under pressure, as a share of that. */
const FULL = 2.1;
/** Below this the brush counts as wet, and its mark is whole. */
const WET = 0.06;

let seed = 1;
/** Start the brush's drift from a fixed place, so a repeated layout draws the same lines. */
export const reseed = (value: number) => (seed = value);

/** A smooth curve through the points of a path, given as points about `step` apart, closer in a bend. */
function smooth(path: Path, step: number) {
	const last = path.length / 2 - 1;
	const points: [number, number][] = [];
	const point = (k: number) => {
		const i = clamp(k, 0, last);
		return [path[2 * i], path[2 * i + 1]];
	};
	const same = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01;
	const angle = (p: number[], q: number[]) =>
		Math.abs(Math.atan2(p[0] * q[1] - p[1] * q[0], p[0] * q[0] + p[1] * q[1]));

	for (let k = 0; k < last; k++) {
		const [before, from, to, after] = [point(k - 1), point(k), point(k + 1), point(k + 2)];
		const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
		if (length < 0.01) continue;
		const way = [(to[0] - from[0]) / 2, (to[1] - from[1]) / 2];
		const out = same(before, from) ? way : [(to[0] - before[0]) / 2, (to[1] - before[1]) / 2];
		const into = same(to, after) ? way : [(after[0] - from[0]) / 2, (after[1] - from[1]) / 2];
		const bend = Math.min((angle(out, way) + angle(way, into)) / 0.16, length / 1.5);
		const steps = Math.max(1, Math.round(length / step), Math.round(bend));
		const curve = (t: number, axis: 0 | 1) => {
			const t2 = t * t;
			const t3 = t2 * t;
			return (
				(2 * t3 - 3 * t2 + 1) * from[axis] +
				(t3 - 2 * t2 + t) * out[axis] +
				(-2 * t3 + 3 * t2) * to[axis] +
				(t3 - t2) * into[axis]
			);
		};
		for (let j = k && points.length ? 1 : 0; j <= steps; j++)
			points.push([curve(j / steps, 0), curve(j / steps, 1)]);
	}
	return points;
}

/**
 * Turn a few points into one stroke of a brush. It drifts a little, as a hand does, and swells and thins
 * on the way. It is heavier on the way down than on the way up, presses at every corner, lifts to a
 * point where it turns back, and runs out of ink towards the end.
 */
export function hand(
	path: Path,
	{ width = 1.25, end = width, jitter = 0.9, step = 5, taper = true, dry = 0.1 }: HandOptions = {}
): Stroke {
	const line = smooth(path, step);
	const drift = (seed += 17.3);
	const lengths = [0];
	for (let i = 1; i < line.length; i++)
		lengths.push(
			lengths[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])
		);
	const total = lengths.at(-1) ?? 0;
	/** 0 where the stroke meets its neighbours: there it must be where they are, as wide and as wet. */
	const free = (s: number, within = 45) => (taper ? 1 : clamp(Math.min(s, total - s) / within));
	const wander = (offset: number, s: number) =>
		free(s) *
		jitter *
		(noise(drift + offset + s * 0.021) + 0.35 * noise(drift + offset + s * 0.09));

	// At a corner the brush turns on the spot: a few points share one place
	const points: { x: number; y: number; angle: number; s: number }[] = [];
	/** Above 0 the brush presses, below 0 it lifts. `reach` is how much of the line around it that takes. */
	const turns: { s: number; press: number; reach: number }[] = [];
	const heading = (i: number) => {
		const k = clamp(i, 0, line.length - 2);
		return Math.atan2(line[k + 1][1] - line[k][1], line[k + 1][0] - line[k][0]);
	};
	line.forEach(([x, y], i) => {
		const s = lengths[i];
		const into = line.length > 1 ? heading(i - 1) : 0;
		const out = line.length > 1 ? heading(i) : 0;
		const turn = Math.atan2(Math.sin(out - into), Math.cos(out - into));
		const steps = Math.abs(turn) > 0.6 ? Math.ceil(Math.abs(turn) / 0.4) : 0;
		if (Math.abs(turn) > 2.7) turns.push({ s, press: -0.8, reach: 15 });
		else if (steps) turns.push({ s, press: 0.5 * Math.min(1, Math.abs(turn) / 1.6), reach: 9 });
		for (let j = 0; j <= steps; j++)
			points.push({
				x: x + wander(0, s),
				y: y + wander(99, s),
				angle: into + turn * (steps ? j / steps : 0.5),
				s
			});
	});

	const count = points.length;
	const array = () => new Float32Array(count);
	const stroke: Stroke = {
		x: array(),
		y: array(),
		acrossX: array(),
		acrossY: array(),
		width: array(),
		dry: array(),
		hairs: clamp(Math.round(width * SPREAD * 1.9), 4, 9),
		seed: drift,
		count,
		left: Infinity,
		right: -Infinity
	};
	const landing = Math.min(8, total * 0.22) || 1;
	const lifting = Math.min(46, total * 0.5) || 1;
	/** A short stroke is only a light touch, and leaves the hand little room to press. */
	const light = taper ? clamp(0.5 + total / 160, 0.5, 1) : 1;
	const room = taper ? clamp(total / 160, 0.3, 1) : 1;
	points.forEach(({ x, y, angle, s }, i) => {
		const swell =
			free(s) *
			room *
			(1.25 * noise(drift + s * 0.0075) +
				0.4 * noise(drift + s * 0.022) +
				0.1 * noise(drift + s * 0.09));
		let press = 0;
		for (const turn of turns) press += turn.press * Math.exp(-(((s - turn.s) / turn.reach) ** 2));
		const ends = taper
			? Math.min(1, 0.45 + (0.55 * s) / landing, 0.08 + (0.92 * (total - s)) / lifting) +
				0.3 * Math.exp(-(((s - landing) / landing) ** 2))
			: 1;
		stroke.x[i] = x;
		stroke.y[i] = y;
		stroke.acrossX[i] = -Math.sin(angle);
		stroke.acrossY[i] = Math.cos(angle);
		const weight =
			Math.exp(0.8 * swell - 0.25 * swell * swell) *
			(1 + 0.38 * Math.sin(angle)) *
			(1 + clamp(press, -0.8, 0.5 * room));
		stroke.width[i] =
			mix(width, end, s / (total || 1)) *
			SPREAD *
			light *
			// However hard it is pressed, a brush only spreads so far
			(FULL * Math.tanh(weight / FULL)) *
			ends;
		stroke.dry[i] = clamp(
			free(s, 160) * (dry * (0.3 + (0.7 * s) / (total || 1)) + 0.14 * noise(drift + s * 0.02))
		);
		stroke.left = Math.min(stroke.left, x);
		stroke.right = Math.max(stroke.right, x);
	});
	return stroke;
}

/** Trace the marks the brush leaves between two points of a stroke. */
function trace(surface: Surface, stroke: Stroke, from: number, to: number) {
	const { x, y, acrossX, acrossY, width, dry, hairs, seed } = stroke;
	/** Part of the brush's mark, between two shares of its width: -1 is one edge, 1 the other. */
	const mark = (a: number, b: number, share: (i: number) => [number, number], round = false) => {
		if (b <= a) return;
		const reach = (i: number, edge: number) => {
			const half = (share(i)[edge] * width[i]) / 2;
			return [x[i] + acrossX[i] * half, y[i] + acrossY[i] * half] as const;
		};
		// A wet brush leaves a round end
		const cap = (i: number, way: number) => {
			if (!round) return;
			for (const turn of [0.25, 0.5, 0.75]) {
				const along = (way * Math.sin(turn * Math.PI) * width[i]) / 2;
				const side = (-way * Math.cos(turn * Math.PI) * width[i]) / 2;
				surface.lineTo(
					x[i] + acrossY[i] * along + acrossX[i] * side,
					y[i] - acrossX[i] * along + acrossY[i] * side
				);
			}
		};
		surface.moveTo(...reach(a, 0));
		for (let i = a + 1; i <= b; i++) surface.lineTo(...reach(i, 0));
		cap(b, 1);
		for (let i = b; i >= a; i--) surface.lineTo(...reach(i, 1));
		cap(a, -1);
		surface.closePath();
	};
	const rough = (i: number): [number, number] => [
		-1 - 0.1 * noise(seed + i * 0.7),
		1 + 0.1 * noise(seed + 50 + i * 0.7)
	];

	const end = Math.min(stroke.count, to) - 1;
	/** The line may run thin, but it never breaks: one hair always has ink. */
	const steady = Math.floor(hairs / 2);
	// Pieces drawn one after the other overlap a little, so that no seam shows
	let i = Math.max(0, from - 2);
	while (i < end) {
		const wet = dry[i] < WET;
		let j = i + 1;
		while (j < end && dry[j] < WET === wet) j++;
		if (wet) mark(i, j, rough, true);
		for (let hair = 0; hair < hairs && !wet; hair++) {
			const middle = -1 + (2 * hair + 1) / hairs;
			const least = hair === steady ? 0.45 : 0;
			/** 1 while the hair has ink, 0 once it has none. The outer ones run dry first. */
			const inked = (k: number) => {
				const left = 0.55 + 0.5 * noise(seed + hair * 31.7 + k * 0.09) - 0.3 * Math.abs(middle);
				return clamp(1 + 5 * (left - dry[k]), least, 1);
			};
			let a = i;
			while (a < j) {
				while (a < j && !inked(a)) a++;
				let b = a;
				while (b < j && inked(b)) b++;
				mark(a, b, (k) => {
					const half = (inked(k) * 1.15) / hairs;
					return [middle - half, middle + half];
				});
				a = b + 1;
			}
		}
		i = j;
	}
}

/** Put part of a stroke on a canvas. */
export function ink(
	context: CanvasRenderingContext2D,
	stroke: Stroke,
	from = 0,
	to = stroke.count,
	alpha = 1
) {
	if (alpha < 0.02) return;
	context.fillStyle = `rgba(${INK_RGB},${alpha})`;
	context.beginPath();
	trace(context, stroke, from, to);
	context.fill();
}

/** A point: the brush set down once, leaning a little. */
function touch(surface: Surface, x: number, y: number, radius: number) {
	const points = 28;
	for (let i = 0; i < points; i++) {
		const [u, v] = [Math.cos((i / points) * TAU), Math.sin((i / points) * TAU)];
		const reach = radius * (1.1 + 0.16 * noise(x * 0.7 + u * 1.1 + v * 0.7));
		const [px, py] = [x + (u * 0.93 - v * 0.54) * reach, y + (u * 0.72 + v * 0.7) * reach];
		if (i) surface.lineTo(px, py);
		else surface.moveTo(px, py);
	}
	surface.closePath();
}

export function dot(
	context: CanvasRenderingContext2D,
	x: number,
	y: number,
	radius: number,
	alpha = 1
) {
	context.fillStyle = `rgba(${INK_RGB},${alpha})`;
	context.beginPath();
	touch(context, x, y, radius);
	context.fill();
}

/** The same marks as the outline of an SVG path, to be filled. */
export class Outline implements Surface {
	d = '';
	moveTo(x: number, y: number) {
		this.d += `M${x.toFixed(2)} ${y.toFixed(2)}`;
	}
	lineTo(x: number, y: number) {
		this.d += `L${x.toFixed(2)} ${y.toFixed(2)}`;
	}
	closePath() {
		this.d += 'Z';
	}
}
export function outline(stroke: Stroke, from = 0, to = stroke.count) {
	const shape = new Outline();
	trace(shape, stroke, from, to);
	return shape.d;
}
export function outlineDot(x: number, y: number, radius: number) {
	const shape = new Outline();
	touch(shape, x, y, radius);
	return shape.d;
}

/** A set of strokes that is drawn a little further on every frame. */
export class Drawing {
	strokes: Stroke[];
	total: number;
	drawn = 0;
	#context: CanvasRenderingContext2D;

	constructor(context: CanvasRenderingContext2D, strokes: Stroke[]) {
		this.#context = context;
		this.strokes = strokes;
		this.total = strokes.reduce((sum, stroke) => sum + stroke.count, 0);
	}

	/** Draw until this share (0 to 1) is on the canvas. Returns true while the brush is still moving. */
	to(share: number) {
		const goal = Math.floor(this.total * clamp(share));
		if (goal <= this.drawn) return this.drawn < this.total;
		let offset = 0;
		for (const stroke of this.strokes) {
			const from = Math.max(0, this.drawn - offset);
			const to = Math.min(stroke.count, goal - offset);
			if (to > from) ink(this.#context, stroke, from, to);
			offset += stroke.count;
			if (offset > goal) break;
		}
		this.drawn = goal;
		return goal < this.total;
	}
}
