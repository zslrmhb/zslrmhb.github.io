import { SEASON_DOODLES, type Doodle, type SeasonDoodle } from './doodles';
import { clamp, noise } from './math';
import { hand, outline, outlineDot, type Path, type Stroke } from './pen';

/** The line through one section of the album, and how to turn a height on the page into a length of it. */
type Part = {
	svg: SVGSVGElement;
	stroke: Stroke;
	/** The line in short pieces, so that only the last one changes while it is being drawn. */
	pieces: SVGPathElement[];
	/** How far along the line each of its points is. */
	along: number[];
	/** Where the section begins on the page, and how tall it is. */
	top: number;
	height: number;
	/** Length of the line before this section, and in it. */
	before: number;
	length: number;
	/** How far down the line crosses the page, and the lengths at which it starts and stops doing so. */
	crossing: number;
	crossFrom: number;
	crossTo: number;
	/** The last section, where the line ends at the boat. */
	ends: boolean;
	/** How many of its points are on the page. */
	drawn: number;
};
/** Points in one piece of the line. */
const PIECE = 24;

export type MarginOptions = {
	/** The drawing for each season, in the order they stand on the page. */
	doodles: SeasonDoodle[];
	still: boolean;
};

const isSmall = () => innerWidth <= 700;

/**
 * One line through the whole album: down a margin, across the page as the water below the hills, down
 * the other margin, and back under each season's name, where it makes that season's drawing. `root` is
 * the album in Album.svelte: an introduction, the seasons and the far shore, each with an empty
 * `svg.margin-line`.
 */
export function mountMargin(root: HTMLElement, { doodles, still }: MarginOptions) {
	let parts: Part[] = [];
	let tip = 0;
	/** The last season must end on the right, where the boat's wake begins. */
	const firstGoesBack = doodles.length % 2 === 0;

	function measure() {
		parts = [];
		const small = isSmall();
		const width = root.clientWidth;
		const left = small ? 11 : Math.max(24, width * 0.032);
		const right = width - left;
		const sway = small ? 2 : 7;
		let before = 0;

		const sections = [...root.querySelectorAll<HTMLElement>(':scope > .album-part')];
		sections.forEach((section, index) => {
			const height = section.offsetHeight;
			const season = index - 1;
			const isShore = index === sections.length - 1;
			const forward = (season % 2 === 0) !== firstGoesBack;
			const direction = forward ? 1 : -1;
			const [from, to] = forward ? [left, right] : [right, left];
			const path: Path = [];
			const extra: Path[] = [];
			const dots: Path[] = [];
			let crossing = 0;

			const down = (x: number, y0: number, y1: number, turn: number) => {
				for (let y = y0; y < y1 - 30; y += 70) {
					const settle = Math.min(1, (y - y0) / 200, (y1 - y) / 200);
					path.push(x + noise(y * 0.0035 + turn) * sway * settle, y);
				}
				path.push(x, y1);
			};
			const across = (x0: number, x1: number) => {
				for (let x = x0; direction * (x1 - x) > 0; x += direction * 70)
					path.push(x, crossing + noise(x * 0.006) * 1.8);
			};

			const water = section.querySelector('.range .far');
			const heading = section.querySelector<HTMLElement>('.season-name');
			if (isShore) crossing = height * 0.56;
			else if (heading) crossing = heading.offsetHeight;
			else if (water)
				// As far below the hills as `--shallows` in range.css
				crossing = water.getBoundingClientRect().bottom - section.getBoundingClientRect().top + 22;
			down(from, 0, crossing - 34, index);
			path.push(from + direction * 4, crossing - 14, from + direction * 22, crossing - 2);

			if (isShore) {
				const boat = section.querySelector<HTMLElement>('.far-boat');
				const wide = boat?.offsetWidth ?? 0;
				const x = width * (small ? 0.3 : 0.34);
				if (boat) {
					boat.style.left = `${x - wide * 0.5}px`;
					boat.style.top = `${crossing - wide * 0.5}px`;
				}
				across(from + direction * 90, x - direction * (wide * 0.56 + 50));
				path.push(x - direction * wide * 0.42, crossing - wide * 0.115);
			} else {
				if (heading) {
					const doodle: Doodle = SEASON_DOODLES[doodles[season]];
					const scale = Math.min(small ? 0.86 : 1.28, crossing * 0.0062);
					const wide = 100 * scale;
					const start = forward
						? width * (small ? 0.56 : 0.63)
						: width * (small ? 0.44 : 0.37) - wide;
					const place = (points: Path) =>
						points.map((value, i) =>
							i % 2 ? crossing - value * scale : start + (forward ? value : 100 - value) * scale
						);
					across(from + direction * 90, forward ? start - 20 : start + wide + 20);
					path.push(...place(doodle.line));
					across((forward ? start + wide : start) + direction * 50, to - direction * 60);
					doodle.extra?.forEach((points) => extra.push(place(points)));
					doodle.dots?.forEach((point) => dots.push(place(point)));
				} else across(from + direction * 90, to - direction * 60);
				path.push(to - direction * 22, crossing + 2, to - direction * 4, crossing + 14);
				down(to, crossing + 34, height, index + 1);
			}

			const svg = section.querySelector<SVGSVGElement>(':scope > .margin-line');
			if (!svg) return;
			const stroke = hand(path, { width: 1.35, jitter: 0.8, step: 7, taper: false, dry: 0.5 });
			const pieces = Array.from({ length: Math.ceil(stroke.count / PIECE) }, () =>
				document.createElementNS('http://www.w3.org/2000/svg', 'path')
			);
			svg.querySelector('.main')?.replaceChildren(...pieces);
			svg.querySelector('.extra')?.setAttribute(
				'd',
				extra
					.map((p) => outline(hand(p, { width: 1.15, jitter: 0.6, step: 4 })))
					.concat(dots.map(([x, y]) => outlineDot(x, y, 2.6)))
					.join('')
			);

			// Where along the line the crossing begins and ends
			const along = [0];
			for (let i = 1; i < stroke.count; i++)
				along.push(
					along[i - 1] + Math.hypot(stroke.x[i] - stroke.x[i - 1], stroke.y[i] - stroke.y[i - 1])
				);
			const length = along.at(-1) ?? 0;
			let start = 0;
			let end = stroke.count - 1;
			if (crossing) {
				while (start < end && stroke.y[start] < crossing - 16) start++;
				while (end > 0 && stroke.y[end] > crossing + 16) end--;
			}
			parts.push({
				svg,
				stroke,
				pieces,
				along,
				top: section.offsetTop,
				height,
				before,
				length,
				crossing,
				crossFrom: crossing ? along[start] : 0,
				crossTo: crossing ? along[end] : 0,
				ends: isShore,
				drawn: 0
			});
			before += length;
		});
	}

	/** How much of the line belongs above this height. A crossing is drawn at once, when it is reached. */
	function lengthAt(y: number) {
		for (const part of parts) {
			if (y >= part.top + part.height && part !== parts.at(-1)) continue;
			const inside = clamp(y - part.top, 0, part.height);
			if (!part.crossing) return part.before + (inside / part.height) * part.length;
			if (inside < part.crossing) return part.before + (inside / part.crossing) * part.crossFrom;
			if (part.ends) return part.before + part.length;
			const below = (inside - part.crossing) / (part.height - part.crossing);
			return part.before + part.crossTo + below * (part.length - part.crossTo);
		}
		return 0;
	}

	let request = 0;
	let last = 0;
	function frame(now: number) {
		request = requestAnimationFrame(frame);
		const dt = Math.min(0.05, (now - last) / 1000 || 0);
		last = now;
		if (document.hidden || !parts.length) return;
		const { top } = root.getBoundingClientRect();
		if (top > innerHeight) return;
		let goal = lengthAt(innerHeight * 0.76 - top);
		// The water is there as soon as the hills are in view
		if (parts[0].crossing < innerHeight * 0.96 - top) goal = Math.max(goal, parts[0].crossTo);
		if (goal > tip) {
			if (goal - tip > 4200) tip = goal - 2600;
			const pace = Math.max((goal - tip) * (1 - Math.exp(-dt * 2.6)), dt * 160);
			tip = still ? goal : Math.min(goal, tip + pace);
		}
		for (const part of parts) {
			const { stroke, pieces, along, before, drawn: from } = part;
			let to = from;
			while (to < stroke.count && along[to] <= tip - before) to++;
			if (to === from) continue;
			part.drawn = to;
			for (let i = Math.max(0, Math.floor((from - 1) / PIECE)); i * PIECE < to; i++)
				pieces[i].setAttribute('d', outline(stroke, i * PIECE, Math.min(to, (i + 1) * PIECE)));
			if (part.crossing && tip - before >= part.crossTo - 60) part.svg.classList.add('on');
		}
	}

	let size = '';
	const observer = new ResizeObserver(() => {
		const next = `${root.clientWidth}×${root.offsetHeight}`;
		if (next === size) return;
		size = next;
		measure();
	});
	observer.observe(root);
	request = requestAnimationFrame(frame);

	return () => {
		observer.disconnect();
		cancelAnimationFrame(request);
	};
}
