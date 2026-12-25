/**
 * Draws any photograph in pen lines. Nothing in here knows about a particular picture, and the same
 * code runs in Node (scripts/draw-photos.mjs) and in the browser, for a photo that has no drawing yet.
 *
 * All numbers in a drawing are in thousandths of the photo's width, so it fits at any size.
 *
 * @typedef {object} PenDrawing
 * @property {number} h height of the picture
 * @property {number[][]} l the strokes, longest first: x, y, then the steps from point to point
 * @property {number | null} z how far down the picture its own horizon lies, 0 to 1, or null
 * @property {number[][]} e lines that run out of the picture at the left or right, carried on: three points each
 *
 * @typedef {[number, number]} Point
 */

const WIDTH = 1000;

/** @param {number} value @param {number} low @param {number} high */
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/**
 * Resample to the working width.
 * @param {ArrayLike<number>} gray @param {number} width @param {number} height
 * @returns {{ pixels: Float32Array, height: number }}
 */
function resize(gray, width, height) {
	const outHeight = Math.round((height * WIDTH) / width);
	const pixels = new Float32Array(WIDTH * outHeight);
	for (let y = 0; y < outHeight; y++) {
		const v = clamp((y + 0.5) * (height / outHeight) - 0.5, 0, height - 1.001);
		const row = Math.floor(v);
		const fy = v - row;
		for (let x = 0; x < WIDTH; x++) {
			const u = clamp((x + 0.5) * (width / WIDTH) - 0.5, 0, width - 1.001);
			const column = Math.floor(u);
			const fx = u - column;
			const i = row * width + column;
			pixels[y * WIDTH + x] =
				(gray[i] * (1 - fx) + gray[i + 1] * fx) * (1 - fy) +
				(gray[i + width] * (1 - fx) + gray[i + width + 1] * fx) * fy;
		}
	}
	return { pixels, height: outHeight };
}

/**
 * Some camera apps save a photo with a flat border and a caption. Find the picture inside.
 * @param {ArrayLike<number>} gray @param {number} width @param {number} height
 * @returns {[number, number, number, number] | null} left, top, right, bottom as fractions, or null without a border
 */
export function findPicture(gray, width, height) {
	/** @param {number} x @param {number} y */
	const at = (x, y) => gray[y * width + x];
	/** Share of `count` samples that match the border. @param {number} count @param {(i: number) => number} sample @param {number} border */
	const flat = (count, sample, border) => {
		let same = 0;
		for (let i = 0; i < count; i++) if (Math.abs(sample(i) - border) <= 9) same++;
		return same / count;
	};
	/** First place after `from` where the picture ends and clean paper begins. @param {number[]} busy @param {number} from */
	const endOf = (busy, from) => {
		for (let i = from; i < busy.length; i++) {
			let clean = 0;
			while (i + clean < busy.length && busy[i + clean] < 0.02) clean++;
			const rest = busy.slice(i).reduce((sum, value) => sum + value, 0);
			if (clean >= Math.max(4, busy.length * 0.009) && rest < (busy.length - i) * 0.12) return i;
		}
		return busy.length;
	};

	for (const border of [at(2, height - 3), at(2, 2)]) {
		const left = flat(height, (y) => at(2, y), border) > 0.985;
		const right = flat(height, (y) => at(width - 3, y), border) > 0.985;
		const top = flat(width, (x) => at(x, 2), border) > 0.985;
		const bottom = flat(width, (x) => at(x, height - 3), border) > 0.985;
		const captionOnly = (border > 244 || border < 11) && !left && !right && !top;
		if (!bottom || !((left && right) || captionOnly)) continue;

		const rows = Array.from({ length: height }, (_, y) => 1 - flat(width, (x) => at(x, y), border));
		let y0 = rows[2] < 0.03 ? 2 : 0;
		while (y0 < height && rows[y0] < 0.03) y0++;
		const y1 = endOf(rows, Math.max(y0, Math.floor(height * 0.45)));
		if (y1 <= y0) continue;

		const columns = Array.from(
			{ length: width },
			(_, x) => 1 - flat(y1 - y0, (k) => at(x, y0 + k), border)
		);
		let x0 = 0;
		while (x0 < width && columns[x0] < 0.03) x0++;
		let x1 = endOf(columns, Math.max(x0, Math.floor(width * 0.45)));
		let lastBusy = width;
		while (lastBusy > x0 && columns[lastBusy - 1] < 0.03) lastBusy--;
		// Equal margins on both sides mean the picture reaches the last busy column
		if (Math.abs(width - x0 - lastBusy) < width * 0.012) x1 = lastBusy;
		if (left && right) y0 = Math.min(y0, x0);

		if (!(left && right)) {
			if (height - y1 < height * 0.04) continue;
			// Below the picture there may be a caption, and otherwise only clean paper
			let marks = 0;
			for (let y = y1 + 7; y < height - 2; y++)
				for (const u of [0.02, 0.05, 0.08, 0.11, 0.14, 0.17, 0.83, 0.86, 0.89, 0.92, 0.95, 0.98])
					if (Math.abs(at(Math.floor(u * width), y) - border) > 9) marks++;
			if (marks > (border > 244 ? 200 : 3)) continue;
		}

		const share = ((x1 - x0) * (y1 - y0)) / (width * height);
		if (share < 0.3 || share > 0.985) continue;
		const inset = 2;
		return [
			(x0 + inset) / width,
			(y0 + (y0 ? inset : 0)) / height,
			(x1 - inset) / width,
			(y1 - inset) / height
		];
	}
	return null;
}

/**
 * Even out light and shadow locally, so dark pictures get lines too.
 * @param {Float32Array} pixels @param {number} height
 */
function level(pixels, height, tiles = 4, limit = 2) {
	const tileWidth = WIDTH / tiles;
	const tileHeight = height / tiles;
	/** @type {Float32Array[]} */
	const curves = [];
	for (let j = 0; j < tiles; j++)
		for (let i = 0; i < tiles; i++) {
			const counts = new Float32Array(256);
			let samples = 0;
			for (let y = Math.floor(j * tileHeight); y < Math.floor((j + 1) * tileHeight); y += 2)
				for (let x = Math.floor(i * tileWidth); x < Math.floor((i + 1) * tileWidth); x += 2) {
					counts[Math.floor(pixels[y * WIDTH + x])]++;
					samples++;
				}
			const top = (limit * samples) / 256;
			let over = 0;
			for (let k = 0; k < 256; k++)
				if (counts[k] > top) {
					over += counts[k] - top;
					counts[k] = top;
				}
			let sum = 0;
			for (let k = 0; k < 256; k++) {
				sum += counts[k] + over / 256;
				counts[k] = (sum / samples) * 255;
			}
			curves.push(counts);
		}

	const out = new Float32Array(pixels.length);
	for (let y = 0; y < height; y++) {
		const v = clamp(y / tileHeight - 0.5, 0, tiles - 1);
		const j = Math.min(tiles - 2, Math.floor(v));
		const fy = v - j;
		for (let x = 0; x < WIDTH; x++) {
			const u = clamp(x / tileWidth - 0.5, 0, tiles - 1);
			const i = Math.min(tiles - 2, Math.floor(u));
			const fx = u - i;
			const value = Math.floor(pixels[y * WIDTH + x]);
			const tile = j * tiles + i;
			out[y * WIDTH + x] =
				(curves[tile][value] * (1 - fx) + curves[tile + 1][value] * fx) * (1 - fy) +
				(curves[tile + tiles][value] * (1 - fx) + curves[tile + tiles + 1][value] * fx) * fy;
		}
	}
	return out;
}

/** @param {Float32Array} pixels @param {number} height @param {number} sigma */
function blur(pixels, height, sigma) {
	const radius = Math.ceil(sigma * 2.6);
	/** @type {number[]} */
	const kernel = [];
	let total = 0;
	for (let i = -radius; i <= radius; i++) {
		const weight = Math.exp((-i * i) / (2 * sigma * sigma));
		kernel.push(weight);
		total += weight;
	}
	for (let i = 0; i < kernel.length; i++) kernel[i] /= total;

	/** Reflect at the borders. @param {number} i @param {number} size */
	const inside = (i, size) => (i < 0 ? -i : i >= size ? 2 * size - 2 - i : i);
	const across = new Float32Array(pixels.length);
	const out = new Float32Array(pixels.length);
	for (let y = 0; y < height; y++)
		for (let x = 0; x < WIDTH; x++) {
			let value = 0;
			for (let i = -radius; i <= radius; i++)
				value += kernel[i + radius] * pixels[y * WIDTH + inside(x + i, WIDTH)];
			across[y * WIDTH + x] = value;
		}
	for (let i = -radius; i <= radius; i++) {
		const weight = kernel[i + radius];
		for (let y = 0; y < height; y++) {
			const from = inside(y + i, height) * WIDTH;
			const to = y * WIDTH;
			for (let x = 0; x < WIDTH; x++) out[to + x] += weight * across[from + x];
		}
	}
	return out;
}

/**
 * Where brightness changes fastest, thinned to one pixel.
 * @param {Float32Array} pixels @param {number} height
 */
function findRidges(pixels, height) {
	const strength = new Float32Array(pixels.length);
	const slope = new Float32Array(pixels.length);
	for (let y = 1; y < height - 1; y++)
		for (let x = 1; x < WIDTH - 1; x++) {
			const i = y * WIDTH + x;
			const [a, b, c] = [pixels[i - WIDTH - 1], pixels[i - WIDTH], pixels[i - WIDTH + 1]];
			const [d, e] = [pixels[i - 1], pixels[i + 1]];
			const [f, g, h] = [pixels[i + WIDTH - 1], pixels[i + WIDTH], pixels[i + WIDTH + 1]];
			const gx = c + 2 * e + h - a - 2 * d - f;
			const gy = f + 2 * g + h - a - 2 * b - c;
			strength[i] = Math.hypot(gx, gy);
			slope[i] = Math.abs(gx) < 1e-6 ? 1e6 : gy / gx;
		}
	for (let y = 0; y < height; y++) {
		const start = y * WIDTH;
		const end = start + WIDTH - 1;
		strength[start] = strength[start + 1];
		strength[end] = strength[end - 1];
		slope[start] = slope[start + 1];
		slope[end] = slope[end - 1];
	}

	const ridges = new Float32Array(pixels.length);
	for (let y = 1; y < height - 1; y++)
		for (let x = 0; x < WIDTH; x++) {
			const i = y * WIDTH + x;
			if (strength[i] < 2) continue;
			const steep = Math.abs(slope[i]);
			const next =
				steep < 0.4142 ? 1 : steep > 2.4142 ? WIDTH : slope[i] > 0 ? WIDTH + 1 : WIDTH - 1;
			const before = strength[i - next] || 0;
			const after = strength[i + next] || 0;
			if (strength[i] > before && strength[i] >= after) ridges[i] = strength[i];
		}
	return ridges;
}

/**
 * Keep strong edges, and weaker ones that touch them.
 * @param {Float32Array} ridges @param {number} low @param {number} high
 */
function findEdges(ridges, low, high) {
	const edges = new Uint8Array(ridges.length);
	/** @type {number[]} */
	const queue = [];
	const around = [-WIDTH - 1, -WIDTH, -WIDTH + 1, -1, 1, WIDTH - 1, WIDTH, WIDTH + 1];
	for (let i = 0; i < ridges.length; i++) {
		if (ridges[i] < high || edges[i]) continue;
		edges[i] = 1;
		queue.push(i);
		while (queue.length) {
			const from = /** @type {number} */ (queue.pop());
			for (const offset of around) {
				const to = from + offset;
				if (to < 0 || to >= ridges.length || edges[to] || ridges[to] < low) continue;
				if (Math.abs((to % WIDTH) - (from % WIDTH)) > 1) continue;
				edges[to] = 1;
				queue.push(to);
			}
		}
	}
	return edges;
}

/** @type {Point[]} */
const NEIGHBOURS = [
	[0, -1],
	[1, 0],
	[0, 1],
	[-1, 0],
	[-1, -1],
	[1, -1],
	[1, 1],
	[-1, 1]
];

/**
 * Follow the pixels the way a hand would, keeping direction at a crossing. Uses up `edges`.
 * @param {Uint8Array} edges @param {number} height @param {number} shortest
 */
function follow(edges, height, shortest) {
	/** @param {number} startX @param {number} startY */
	const walk = (startX, startY) => {
		let [x, y] = [startX, startY];
		let [dx, dy] = [0, 0];
		/** @type {Point[]} */
		const path = [[x, y]];
		edges[y * WIDTH + x] = 0;
		for (;;) {
			/** @type {Point | null} */
			let best = null;
			let score = -9;
			for (const [u, v] of NEIGHBOURS) {
				const [nextX, nextY] = [x + u, y + v];
				if (nextX < 0 || nextY < 0 || nextX >= WIDTH || nextY >= height) continue;
				if (!edges[nextY * WIDTH + nextX]) continue;
				const straight = (u * dx + v * dy) / (Math.hypot(u, v) * (Math.hypot(dx, dy) || 1));
				const value = straight + (u && v ? 0 : 0.01);
				if (value > score) {
					score = value;
					best = [nextX, nextY];
				}
			}
			if (!best) return path;
			[x, y] = best;
			edges[y * WIDTH + x] = 0;
			path.push(best);
			const recent = path[Math.max(0, path.length - 6)];
			[dx, dy] = [x - recent[0], y - recent[1]];
		}
	};

	/** @type {Point[][]} */
	const paths = [];
	for (let y = 0; y < height; y++)
		for (let x = 0; x < WIDTH; x++) {
			if (!edges[y * WIDTH + x]) continue;
			const forward = walk(x, y);
			const back = walk(x, y).reverse();
			back.pop();
			const path = back.concat(forward);
			if (path.length >= shortest) paths.push(path);
		}
	return paths;
}

/** @param {Point[]} path @returns {Point[]} */
const soften = (path, reach = 3) =>
	path.map((_, i) => {
		let [x, y] = [0, 0];
		for (let j = -reach; j <= reach; j++) {
			const point = path[clamp(i + j, 0, path.length - 1)];
			x += point[0];
			y += point[1];
		}
		return [x / (2 * reach + 1), y / (2 * reach + 1)];
	});

/** @param {Point[]} path */
function lengthOf(path) {
	let length = 0;
	for (let i = 1; i < path.length; i++)
		length += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
	return length;
}

/**
 * Drop points that a straight line would pass within `tolerance` of.
 * @param {Point[]} path @param {number} tolerance
 */
function simplify(path, tolerance) {
	const keep = new Uint8Array(path.length);
	keep[0] = keep[path.length - 1] = 1;
	/** @type {Point[]} */
	const stack = [[0, path.length - 1]];
	while (stack.length) {
		const [a, b] = /** @type {Point} */ (stack.pop());
		const [ax, ay] = path[a];
		const [bx, by] = path[b];
		const length = Math.hypot(bx - ax, by - ay);
		let farthest = 0;
		let index = -1;
		for (let i = a + 1; i < b; i++) {
			const [px, py] = path[i];
			const distance =
				length < 1e-6
					? Math.hypot(px - ax, py - ay)
					: Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / length;
			if (distance > farthest) {
				farthest = distance;
				index = i;
			}
		}
		if (farthest > tolerance) {
			keep[index] = 1;
			stack.push([a, index], [index, b]);
		}
	}
	return path.filter((_, i) => keep[i]);
}

/**
 * The picture's own horizon: a level line, or pieces of one, across most of its width.
 * One long stroke counts for more than many short ones.
 * @param {Point[][]} paths @param {number} height
 */
function findHorizon(paths, height) {
	/** @type {{ y: number, columns: Set<number> }[]} */
	const levels = [];
	for (const path of paths) {
		const columns = new Set();
		let sum = 0;
		let count = 0;
		for (let i = 8; i < path.length; i += 8) {
			const [a, b] = [path[i - 8], path[i]];
			const run = Math.abs(b[0] - a[0]);
			if (run < 5 || Math.abs(b[1] - a[1]) > run * 0.16) continue;
			columns.add(Math.floor((a[0] + b[0]) / 16));
			sum += (a[1] + b[1]) / 2;
			count++;
		}
		if (count > 3) levels.push({ y: sum / count, columns });
	}

	let best = 0;
	let horizon = null;
	for (const middle of levels) {
		if (middle.y < height * 0.16 || middle.y > height * 0.93) continue;
		const covered = new Set();
		let longest = 0;
		let sum = 0;
		let weight = 0;
		for (const { y, columns } of levels) {
			if (Math.abs(y - middle.y) >= 10) continue;
			columns.forEach((column) => covered.add(column));
			longest = Math.max(longest, columns.size);
			sum += y * columns.size;
			weight += columns.size;
		}
		const score = covered.size + longest * 0.8;
		if (covered.size >= 54 && score > best) {
			best = score;
			horizon = sum / weight;
		}
	}
	return best >= 88 && horizon !== null ? horizon / height : null;
}

/**
 * Lines that run into the left or right edge keep going across the paper.
 * Two that lean together meet, the way rails do.
 * @param {Point[][]} paths @param {number} height
 */
function findLinesBeyond(paths, height) {
	/** @type {number[][]} */
	const out = [];
	for (const side of [0, 1]) {
		const edge = side * WIDTH;
		/** @type {{ y: number, slope: number, length: number, reach: number }[]} */
		const found = [];
		for (const path of paths)
			for (const inward of [path, path.slice().reverse()]) {
				if (Math.abs(inward[0][0] - edge) > 7) continue;
				const length = lengthOf(inward);
				if (length < 90) continue;
				const start = inward[0];
				let i = 0;
				let walked = 0;
				while (i < inward.length - 1 && walked < Math.min(150, length * 0.6)) {
					walked += Math.hypot(inward[i + 1][0] - inward[i][0], inward[i + 1][1] - inward[i][1]);
					i++;
				}
				const end = inward[i];
				const direct = Math.hypot(end[0] - start[0], end[1] - start[1]);
				const across = Math.abs(start[0] - end[0]);
				if (direct / walked < 0.965 || across < direct * 0.58) continue;
				if (start[1] < 4 || start[1] > height - 4) continue;
				const slope = (start[1] - end[1]) / Math.max(1, across);
				found.push({ y: start[1], slope, length, reach: 0 });
			}

		found.sort((a, b) => b.length - a.length);
		/** @type {typeof found} */
		const kept = [];
		for (const line of found)
			if (kept.length < 6 && kept.every((other) => Math.abs(line.y - other.y) > 26))
				kept.push(line);

		for (const line of kept) {
			line.reach = Math.min(165, 46 + line.length * 0.16);
			for (const other of kept) {
				if (line === other || Math.abs(line.y - other.y) <= 60) continue;
				if (Math.abs(line.slope) >= 0.6 || Math.abs(other.slope) >= 0.6) continue;
				const meet = (other.y - line.y) / (line.slope - other.slope);
				if (meet > 60 && meet < 330)
					line.reach = Math.max(Math.min(line.reach, meet), meet < 300 ? meet : 0);
			}
		}

		const direction = side ? 1 : -1;
		for (const { y, slope, reach } of kept)
			out.push(
				[
					edge,
					y,
					edge + direction * reach * 0.5,
					y + slope * reach * 0.5,
					edge + direction * reach,
					y + slope * reach
				].map(Math.round)
			);
	}
	return out;
}

/**
 * Draw a picture from its brightness values (0 to 255, one per pixel).
 * @param {ArrayLike<number>} gray @param {number} width @param {number} height
 * @returns {PenDrawing}
 */
export function draw(gray, width, height, { ink = 15000, most = 130 } = {}) {
	const resized = resize(gray, width, height);
	const h = resized.height;
	const pixels = level(resized.pixels, h);
	let sigma = 2.5 * Math.max(1, Math.sqrt(h / WIDTH));
	let ridges = findRidges(blur(pixels, h, sigma), h);
	/** @param {number} low @param {number} high @param {number} points @param {number} length */
	const attempt = (low, high, points, length) =>
		follow(findEdges(ridges, low, high), h, points)
			.map((path) => soften(path))
			.filter((path) => lengthOf(path) > length);
	/** @param {Point[][]} list */
	const inkOf = (list) => list.reduce((sum, path) => sum + lengthOf(path), 0);

	// Fewer, longer strokes where the picture is busy: ask for stronger edges until it has room to breathe
	let [low, high] = [26, 74];
	/** @type {Point[][]} */
	let paths = [];
	for (let i = 0; i < 9; i++) {
		paths = attempt(low, high, 34, 44);
		if (inkOf(paths) < ink * Math.max(1, h / WIDTH)) break;
		low *= 1.28;
		high *= 1.28;
		if (i === 3) ridges = findRidges(blur(pixels, h, (sigma *= 1.22)), h);
	}
	if (inkOf(paths) < 2600) paths = attempt(9, 26, 30, 30);
	paths.sort((a, b) => lengthOf(b) - lengthOf(a));

	const strokes = [];
	for (const path of paths.slice(0, most)) {
		const points = simplify(path, 1.7).map(([x, y]) => [Math.round(x), Math.round(y)]);
		if (points.length < 2) continue;
		const stroke = [...points[0]];
		for (let i = 1; i < points.length; i++)
			stroke.push(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
		strokes.push(stroke);
	}
	const horizon = findHorizon(paths, h);
	return {
		h,
		l: strokes,
		z: horizon === null ? null : Number(horizon.toFixed(3)),
		e: findLinesBeyond(paths, h)
	};
}

/**
 * Draw an image that the browser has loaded.
 * @param {ImageBitmap} image
 */
export function drawImage(image) {
	const width = Math.min(WIDTH, image.width);
	const height = Math.round((width * image.height) / image.width);
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext('2d', { willReadFrequently: true });
	if (!context) throw new Error('Canvas is unavailable');
	context.drawImage(image, 0, 0, width, height);
	const { data } = context.getImageData(0, 0, width, height);
	const gray = new Float32Array(width * height);
	for (let i = 0; i < gray.length; i++)
		gray[i] = data[4 * i] * 0.299 + data[4 * i + 1] * 0.587 + data[4 * i + 2] * 0.114;
	return draw(gray, width, height);
}
