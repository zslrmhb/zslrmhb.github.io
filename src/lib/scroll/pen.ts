import { clamp, noise } from './math.ts';

/** Flat list of coordinates: x, y, x, y… A doubled point is a corner. */
export type Path = number[];

export type Stroke = {
	x: Float32Array;
	y: Float32Array;
	/** Line width at every point; it swells and thins like brush-and-ink outline drawing. */
	width: Float32Array;
	count: number;
	/** Leftmost and rightmost x, used to skip strokes that are off screen. */
	left: number;
	right: number;
};

type HandOptions = { width?: number; jitter?: number; step?: number; taper?: boolean };

export const INK_RGB = '40,50,58';

let seed = 1;
/** Start the pen's drift from a fixed place, so a repeated layout draws the same lines. */
export const reseed = (value: number) => (seed = value);

/** Turn a few points into a line drawn by hand: a smooth curve with a slight drift. */
export function hand(
	path: Path,
	{ width = 1.25, jitter = 0.9, step = 5, taper = true }: HandOptions = {}
): Stroke {
	const last = path.length / 2 - 1;
	const xs: number[] = [];
	const ys: number[] = [];
	const point = (k: number) => {
		const i = clamp(k, 0, last);
		return [path[2 * i], path[2 * i + 1]];
	};
	const same = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01;

	for (let k = 0; k < last; k++) {
		const [before, from, to, after] = [point(k - 1), point(k), point(k + 1), point(k + 2)];
		const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
		if (length < 0.01) continue;
		const steps = Math.max(1, Math.round(length / step));
		const cornerStart = same(before, from);
		const cornerEnd = same(to, after);
		const curve = (t: number, axis: 0 | 1) => {
			const t2 = t * t;
			const t3 = t2 * t;
			const out = cornerStart ? (to[axis] - from[axis]) * 0.5 : (to[axis] - before[axis]) / 2;
			const into = cornerEnd ? (to[axis] - from[axis]) * 0.5 : (after[axis] - from[axis]) / 2;
			return (
				(2 * t3 - 3 * t2 + 1) * from[axis] +
				(t3 - 2 * t2 + t) * out +
				(-2 * t3 + 3 * t2) * to[axis] +
				(t3 - t2) * into
			);
		};
		for (let j = k && xs.length ? 1 : 0; j <= steps; j++) {
			xs.push(curve(j / steps, 0));
			ys.push(curve(j / steps, 1));
		}
	}

	const count = xs.length;
	const along = [0];
	for (let i = 1; i < count; i++)
		along.push(along[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]));
	const total = along[count - 1] ?? 0;
	const drift = (seed += 17.3);
	const stroke: Stroke = {
		x: new Float32Array(count),
		y: new Float32Array(count),
		width: new Float32Array(count),
		count,
		left: Infinity,
		right: -Infinity
	};
	const wander = (offset: number, distance: number) =>
		noise(drift + offset + distance * 0.021) * jitter +
		noise(drift + offset + distance * 0.09) * jitter * 0.35;

	for (let i = 0; i < count; i++) {
		const s = along[i];
		const pressure = 1 + 0.42 * noise(drift + s * 0.017) + 0.2 * noise(drift + s * 0.07);
		const ends = taper ? Math.min(1, 0.4 + s / 16, 0.22 + (total - s) / 22) : 1;
		stroke.x[i] = xs[i] + wander(0, s);
		stroke.y[i] = ys[i] + wander(99, s);
		stroke.width[i] = width * pressure * ends;
		stroke.left = Math.min(stroke.left, stroke.x[i]);
		stroke.right = Math.max(stroke.right, stroke.x[i]);
	}
	return stroke;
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
	// Round ends overlap, which shows as a row of dots as soon as the ink is thin
	context.lineCap = alpha < 1 ? 'butt' : 'round';
	context.strokeStyle = `rgba(${INK_RGB},${alpha})`;
	for (let i = Math.max(1, from); i < to; i++) {
		context.lineWidth = stroke.width[i];
		context.beginPath();
		context.moveTo(stroke.x[i - 1], stroke.y[i - 1]);
		context.lineTo(stroke.x[i], stroke.y[i]);
		context.stroke();
	}
}

/** The same hand as one SVG path. */
export function trail(path: Path, options: HandOptions = {}) {
	const stroke = hand(path, { jitter: 0.8, step: 7, taper: false, ...options });
	let d = '';
	for (let i = 0; i < stroke.count; i++)
		d += `${i ? 'L' : 'M'}${stroke.x[i].toFixed(1)} ${stroke.y[i].toFixed(1)}`;
	return { d, stroke };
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

	/** Draw until this share (0 to 1) is on the canvas. Returns true while the pen is still moving. */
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
