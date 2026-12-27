import { clamp, noise, random } from './math.ts';
import type { Surface } from './pen.ts';

/** One dab of the brush, for one photograph. `y` is its height above the ground. */
export type Dab = { x: number; y: number };
export type Range = {
	/** In the order the photographs were given: hill by hill, and from left to right in each. */
	dabs: Dab[];
	/** Where the middle of each hill is. */
	middles: number[];
	/** Length of a dab. */
	size: number;
	/** The top of the highest hill. */
	top: number;
};

/** A dab lies on its side, and the next one covers a little of it. */
const ALONG = 0.8;
const UP = 0.36;
/** How steep a hill would like to be, while it has room to spread. */
const SLOPE = 0.5;

/** Room on the line for every hill. A fuller one gets more, but never so much that the next cannot be read. */
function share(counts: number[], width: number) {
	const mean = counts.reduce((sum, count) => sum + count, 0) / (counts.length || 1) || 1;
	const shares = counts.map((count) => 1.6 + Math.sqrt(count / mean));
	const unit = width / (shares.reduce((sum, part) => sum + part, 0) || 1);
	return shares.map((part) => part * unit);
}

/** How far a hill reaches to each side of its middle, and how high, if nothing stood beside it. */
function shape(count: number, room: number, middle: number, width: number, size: number) {
	const area = count * size * size * ALONG * UP;
	const half = Math.min(room * 0.95, Math.sqrt((3 * area) / (4 * SLOPE)));
	const [left, right] = [Math.min(half, middle), Math.min(half, width - middle)];
	return { left, right, high: (3 * area) / (2 * (left + right) || 1) };
}

function pileUp(counts: number[], width: number, size: number): Range {
	const [along, up] = [size * ALONG, size * UP];
	const rooms = share(counts, width);
	const middles = rooms.map((room, hill) =>
		rooms.slice(0, hill).reduce((sum, before) => sum + before, room / 2)
	);
	const shapes = counts.map((count, hill) => shape(count, rooms[hill], middles[hill], width, size));

	// Every hill bids for places on one lattice, and those nearest to the heart of a hill go first
	const bids: { hill: number; row: number; column: number; cost: number }[] = [];
	counts.forEach((count, hill) => {
		if (!count) return;
		const middle = middles[hill];
		const { left, right, high } = shapes[hill];
		const half = (left + right) / 2;
		const seed = (counts.length - hill) * 31.7;
		const peak = (random(seed) - 0.5) * 0.6 * Math.min(left, right);
		const rows = Math.ceil((high * 1.6) / up) + 3;
		// It may lean on its neighbours, but never come out on their other side
		const reach = half * 1.7 + along * 2;
		const start = Math.max(middles[hill - 1] ?? 0, middle - reach);
		const end = Math.min(middles[hill + 1] ?? width, middle + reach);
		for (let column = Math.ceil(start / along); column < Math.floor(end / along); column++)
			for (let row = 0; row < rows; row++) {
				const x = (column + (row % 2) / 2) * along - middle;
				const side = x < peak ? (peak - x) / (left + peak) : (x - peak) / (right - peak);
				const ridge = 0.16 * noise(seed + (x / half) * 2.4) + 0.08 * noise(seed + (x / half) * 6);
				bids.push({ hill, row, column, cost: ((row + 0.5) * up) / high + side ** 2 - ridge });
			}
	});
	bids.sort((a, b) => a.cost - b.cost);

	const hills: Dab[][] = counts.map(() => []);
	const taken = new Set<string>();
	const put = (hill: number, row: number, column: number) => {
		const place = `${row},${column}`;
		if (hills[hill].length === counts[hill] || taken.has(place)) return;
		taken.add(place);
		const seed = column * 13.7 + row * 7.3;
		hills[hill].push({
			x: (column + (row % 2) / 2 + (random(seed) - 0.5) * 0.5) * along,
			y: (row + 0.5 + (random(seed + 0.4) - 0.5) * 0.7) * up
		});
	};
	for (const { hill, row, column } of bids) put(hill, row, column);
	// A small hill between two large ones may find its places taken. What is left of it looks over them
	counts.forEach((count, hill) => {
		const wide = Math.ceil(rooms[hill] / along);
		const from = Math.round(middles[hill] / along - wide / 2);
		for (let row = 0; hills[hill].length < count; row++)
			for (let i = 0; i < wide; i++) put(hill, row, from + i);
	});

	const dabs = hills.flatMap((hill) => hill.sort((a, b) => a.x - b.x));
	return { dabs, middles, size, top: dabs.reduce((top, { y }) => Math.max(top, y), 0) };
}

/**
 * Piles up one dab for every photograph, a hill for every group. A few photographs make a low islet;
 * once a hill has filled its place on the line it can only rise, and leans on its neighbours. The dabs
 * get smaller until the highest hill fits, so the whole album is in view at once, however large.
 */
export function pile(
	counts: number[],
	{ width, height, largest }: { width: number; height: number; largest: number }
) {
	// The dabs of all hills together would fill about this part of the paper above the line
	const paper = 0.75 * width * height;
	const count = counts.reduce((sum, count) => sum + count, 0) || 1;
	let size = Math.min(largest, Math.sqrt(paper / (count * ALONG * UP)));
	let range = pileUp(counts, width, size);
	while (size > 1.5 && range.top > height - size * 0.3)
		range = pileUp(counts, width, (size *= 0.94));
	return range;
}

/** The dab nearest to a place, or to an `x` alone. Being beside it counts for more than being above it. */
export function nearest(dabs: Dab[], x: number, y?: number) {
	let best = 0;
	let least = Infinity;
	dabs.forEach((dab, i) => {
		const distance = (dab.x - x) ** 2 + (y === undefined ? 0 : ((dab.y - y) * 0.8) ** 2);
		if (distance < least) [best, least] = [i, distance];
	});
	return best;
}

/** The mark of a brush laid on its side: a full head, and a tail where it leaves the paper. */
export function lay(surface: Surface, x: number, y: number, size: number, seed: number) {
	const points = size < 9 ? 10 : 22;
	const lean = 0.05 + (random(seed) - 0.5) * 0.3;
	const long = size * (0.56 + 0.12 * random(seed + 1));
	const tall = size * (0.185 + 0.06 * random(seed + 2));
	const [cos, sin] = [Math.cos(lean), Math.sin(lean)];
	for (let i = 0; i < points; i++) {
		const turn = (i / points) * Math.PI * 2;
		const [u, v] = [Math.cos(turn), Math.sin(turn)];
		const rough = 1 + 0.1 * noise(seed * 3.7 + u * 1.9 + v * 2.3);
		const px = u * long * rough;
		const py = v * tall * rough * clamp(1.12 - 0.4 * u - 0.2 * u * u, 0.15, 1.4);
		const [atX, atY] = [x + px * cos - py * sin, y + px * sin + py * cos];
		if (i) surface.lineTo(atX, atY);
		else surface.moveTo(atX, atY);
	}
	surface.closePath();
}

/** Every photograph has a dab of its own shape, wherever it lies. */
export const seedOf = (id: string) => Number(id.slice(-5));

/** A dab in the colour of its photograph. It is wet, so its edge has run a little and is paler. */
export function paint(
	context: CanvasRenderingContext2D,
	{
		x,
		y,
		size,
		colour,
		seed,
		alpha
	}: Dab & {
		size: number;
		colour: string;
		seed: number;
		alpha: number;
	}
) {
	context.fillStyle = colour;
	for (const [spread, strength] of [
		[1.12, 0.2],
		[0.96, 0.78]
	]) {
		context.globalAlpha = strength * alpha;
		context.beginPath();
		lay(context, x, y, size * spread, seed);
		context.fill();
	}
}
