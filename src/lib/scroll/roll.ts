import { BIRD, doodleFor } from './doodles';
import ridgeAndCutouts from './ink/things.json';
import { Line, type Stop } from './line';
import { clamp, ease, mix, random, noise, step, TAU } from './math';
import { Drawing, hand, INK_RGB, ink, reseed, type Path, type Stroke } from './pen';
import { findPhoto, penDrawing, strokesOf } from './photos';
import {
	bridgeStop,
	doodleStop,
	drawWall,
	gateStop,
	mountains,
	placeGate,
	rim,
	SKYLIGHT_HALF_WIDTH,
	type Gate
} from './scenery';
import { planByHand, planFrom, type ScenePlan } from './scenes';

const INK = ridgeAndCutouts as unknown as Record<string, Path[]>;

/** Sizes of the cut-outs: height, and where their feet meet the line. Both in widths; no feet, no line. */
const THINGS: Record<string, { height: number; feet?: number }> = {
	peaks: { height: 0.6815 },
	cat: { height: 1.614, feet: 1.585 },
	crow: { height: 1.512, feet: 1.012 },
	duck: { height: 0.474, feet: 0.385 },
	palms: { height: 1.09, feet: 1.085 },
	cloud: { height: 0.764 }
};

type Scene = {
	element: HTMLElement;
	canvas: HTMLCanvasElement;
	image: HTMLImageElement;
	ratio: number;
	plan: ScenePlan | null;
	x: number;
	width: number;
	drawing?: Drawing;
	/** When the pen started on it. */
	since?: number;
};
type Thing = {
	element: HTMLElement;
	canvas: HTMLCanvasElement;
	name: string;
	x: number;
	width: number;
	drawing?: Drawing;
	since?: number;
};
type Bird = {
	x: number;
	scale: number;
	mirrored: boolean;
	/** How far it has hopped off the line, and how fast it is moving. */
	height: number;
	speed: number;
	strokes: Stroke[];
	eye: [number, number];
};
type Ring = { x: number; y: number; age: number; size: number; turn: number };

export type RollOptions = {
	/** Titles and drawings of the projects on the scroll, in order. */
	projects: { title: string; pen?: string }[];
	/** What waits behind the skylight. */
	beyond: string;
	/** The reader asked for less motion: everything is simply there. */
	still: boolean;
	onpress: () => void;
	/** The reader has come to another part of the scroll; empty means the water. */
	onplace: (id: string) => void;
	/** The skylight has filled the window, or the scroll is back. */
	onthrough: (through: boolean) => void;
};

const isPhone = () => innerWidth <= 700;
const smooth = (from: Path, a: Path, b: Path, to: Path, steps = 14) => {
	const path: Path = [];
	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		const u = 1 - t;
		for (const axis of [0, 1])
			path.push(
				u * u * u * from[axis] +
					3 * u * u * t * a[axis] +
					3 * u * t * t * b[axis] +
					t * t * t * to[axis]
			);
	}
	return path;
};
const scaled = (paths: Path[], scale: number) => paths.map((path) => path.map((v) => v * scale));

function context2d(canvas: HTMLCanvasElement) {
	const context = canvas.getContext('2d');
	if (!context) throw new Error('Canvas is unavailable');
	return context;
}

/**
 * The sideways scroll: a boat (a point), its wake (a line) and a skylight (a plane). Scrolling down
 * the page, or pulling the paper sideways, moves it past the window while the pen runs ahead; at the
 * end the skylight opens and leads into the album.
 *
 * `root` holds the markup of Handscroll.svelte. Everything is laid out from the size of its parts,
 * so lists and photographs can grow without anything here changing.
 */
export function mountRoll(root: HTMLElement, options: RollOptions) {
	const { still } = options;
	const get = <T extends HTMLElement>(selector: string) => {
		const element = root.querySelector<T>(selector);
		if (!element) throw new Error(`The scroll is missing ${selector}`);
		return element;
	};
	const all = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];

	const view = get('.view');
	const roll = get('.roll');
	const pen = get<HTMLCanvasElement>('.pen');
	const paper = context2d(pen);
	const shore = get('.shore-start');
	const boat = get('.boat');
	const boatCanvas = get<HTMLCanvasElement>('.boat canvas');
	const gateButton = get<HTMLButtonElement>('.gate');
	const hills = get('.hills');
	const bridge = get('.bridge');
	const sections = all('section[id]');
	const last = get('.last');
	const far = {
		photo: get<HTMLImageElement>('.far .photo'),
		drawn: get<HTMLCanvasElement>('.far .drawn'),
		tear: get('.far .tear'),
		sky: get<HTMLImageElement>('.far .sky')
	};

	const stop = new AbortController();
	const { signal } = stop;

	let width = 0;
	let height = 0;
	let pixels = 1;
	/** Length of the paper beyond the first window, and of the way through the skylight. */
	let length = 0;
	let passage = 0;
	let line = new Line(0);
	let position = 0;
	let target = 0;
	/** How far along the scroll the pen has come. */
	let tip = 0;
	let clock = 0;
	let started = false;
	let through = false;
	let place = '';
	/** How fast the paper still runs after a finger has let go, in pixels a second. */
	let glide = 0;
	let painted = '';
	let birds: Bird[] = [];
	let rings: Ring[] = [];
	const mouse = { x: -999, y: -999 };
	const float = { x: 0, y: 0, goalX: 0, goalY: 0, width: 200, drawing: null as Drawing | null };
	let gate: Gate = { left: 0, radius: 1, x: 0, y: 0, closedAt: 0 };
	const beyond = {
		width: 0,
		height: 0,
		/** 0 to 1: how far the skylight has opened. */
		open: 0,
		/** Seconds since it began to. */
		age: 0,
		sky: 0,
		rim: [] as Stroke[],
		rimPoints: 0,
		drawing: null as Drawing | null
	};

	const things: Thing[] = all('.thing').map((element) => ({
		element,
		canvas: element.querySelector('canvas') as HTMLCanvasElement,
		name: element.dataset.cutout ?? '',
		x: 0,
		width: 0
	}));
	const scenes: Scene[] = all('.scene').map((element) => {
		const id = element.dataset.photo ?? '';
		return {
			element,
			canvas: element.querySelector('canvas') as HTMLCanvasElement,
			image: element.querySelector('img') as HTMLImageElement,
			ratio: Number(element.dataset.ratio),
			plan: planByHand(id),
			x: 0,
			width: 0
		};
	});
	const plans = scenes.map(async (scene) => {
		if (scene.plan) return false;
		const drawing = await penDrawing(scene.element.dataset.photo ?? '');
		scene.plan = planFrom(drawing, scene.ratio);
		return true;
	});

	// ---- Layout

	function sizeScenes() {
		for (const scene of scenes) {
			const { height: share, horizon } = scene.plan ?? { height: 0.46, horizon: 1 };
			const tall = Math.min(
				share * height,
				((isPhone() ? 0.84 : 0.6) * width) / scene.ratio,
				(line.y - (height < 480 ? 58 : 74)) / horizon,
				horizon < 1 ? (height - line.y - 12) / (1 - horizon) : Infinity
			);
			scene.width = tall * scene.ratio;
			const { style } = scene.element;
			style.setProperty('--picture-width', `${scene.width}px`);
			style.setProperty('--picture-height', `${tall}px`);
			style.setProperty('--picture-top', `${line.y - horizon * tall}px`);
		}
		for (const row of all('.under .row')) {
			const item = row.firstElementChild as HTMLElement | null;
			if (item && row.parentElement)
				row.parentElement.style.width = `${row.children.length * item.offsetWidth}px`;
		}
	}

	function drawScene(scene: Scene): Stop | null {
		const { plan, canvas } = scene;
		if (!plan) return null;
		const scale = scene.width;
		const tall = scale / scene.ratio;
		const top = line.y - plan.horizon * tall;
		scene.x = scene.element.offsetLeft;
		const [left, above, right, below] = plan.room.map((value) => value * scale);
		canvas.width = (scale + left + right) * pixels;
		canvas.height = (tall + above + below) * pixels;
		Object.assign(canvas.style, {
			left: `${-left}px`,
			top: `${top - above}px`,
			width: `${scale + left + right}px`,
			height: `${tall + above + below}px`
		});
		const context = context2d(canvas);
		context.setTransform(pixels, 0, 0, pixels, left * pixels, above * pixels);
		scene.drawing = new Drawing(
			context,
			scaled(plan.strokes, scale / 1000).map((path) =>
				hand(path, { width: 1.15, jitter: 0.5, step: 4 })
			)
		);
		if (scene.since !== undefined) scene.drawing.to(1);
		if (!plan.inPlaceOfLine) return null;
		const [from, to] = plan.inPlaceOfLine;
		return { from: scene.x + from * scale, to: scene.x + to * scale, draw: () => {} };
	}

	function drawThing(thing: Thing) {
		const { element, canvas } = thing;
		const { height: tall, feet } = THINGS[thing.name];
		const wide = element.offsetWidth;
		if (feet !== undefined) element.style.top = `${line.y - feet * wide}px`;
		if (thing.name !== 'peaks') element.style.height = `${tall * wide}px`;
		canvas.width = wide * pixels;
		canvas.height = tall * wide * pixels;
		const context = context2d(canvas);
		context.setTransform(pixels, 0, 0, pixels, 0, 0);
		thing.x = ((element.offsetParent as HTMLElement | null)?.offsetLeft ?? 0) + element.offsetLeft;
		thing.width = wide;
		thing.drawing = new Drawing(
			context,
			scaled(INK[thing.name] ?? [], wide / 1000).map((path) =>
				hand(path, { width: 1.1, jitter: 0.35, step: 3 })
			)
		);
		if (thing.since !== undefined) thing.drawing.to(1);
	}

	function drawHills(): Stop {
		const element = hills.querySelector<HTMLElement>('[data-cutout=peaks]');
		const result = mountains(INK.ridge[0], hills.offsetLeft, hills.offsetWidth, line.y, {
			width,
			height
		});
		if (element) {
			const { left, top, width: wide, height: tall } = result.image;
			Object.assign(element.style, {
				left: `${left}px`,
				top: `${top}px`,
				width: `${wide}px`,
				height: `${tall}px`
			});
			for (const child of element.querySelectorAll<HTMLElement>('img, canvas'))
				child.style.clipPath = result.outline;
		}
		return result.stop;
	}

	/** One bird on the line above each place in Experience; it hops when the pointer comes near. */
	function placeBirds() {
		birds = all('#life .row li:not(.all)').map((item, i) => {
			const scale = [0.42, 0.36, 0.46, 0.38, 0.43, 0.37][i % 6];
			const mirrored = [false, true, true, false, true, false][i % 6];
			const x =
				(item.closest<HTMLElement>('.under')?.offsetLeft ?? 0) +
				item.offsetLeft +
				[34, 58, 26, 70, 40, 52][i % 6];
			const turn = (path: Path) =>
				path.map((v, axis) => (axis % 2 ? -v * scale : (mirrored ? 80 - v : v) * scale));
			const [eyeX, eyeY] = turn(BIRD.dots[0]);
			return {
				x,
				scale,
				mirrored,
				height: 0,
				speed: 0,
				strokes: [
					hand(turn(BIRD.line), { width: 1.25, jitter: 0.35, step: 3 }),
					...BIRD.extra.map((path) => hand(turn(path), { width: 1, jitter: 0.25, step: 3 }))
				],
				eye: [eyeX, eyeY]
			};
		});
	}

	function layBoat() {
		float.width = boat.offsetWidth;
		boatCanvas.width = float.width * pixels;
		boatCanvas.height = float.width * 0.688 * pixels;
		const context = context2d(boatCanvas);
		context.setTransform(pixels, 0, 0, pixels, 0, 0);
		float.drawing = new Drawing(
			context,
			scaled(INK.boat, float.width / 1000).map((path) =>
				hand(path, { width: 1.15, jitter: 0.35, step: 3 })
			)
		);
		if (started) {
			float.goalX = clamp(float.goalX, width * 0.2, width * 0.72);
			float.x = float.goalX;
		} else {
			float.x = float.goalX = width * (isPhone() ? 0.42 : 0.55);
			float.y = float.goalY = height * 0.55;
			tip = float.x;
			started = true;
		}
	}

	/** The far side: the same photograph twice, once drawn and once real, one exactly over the other. */
	function layBeyond() {
		beyond.rim = scaled(INK.sky, gate.radius / 1000).map((path) =>
			hand(path, { width: 1.05, jitter: 0.3, step: 3 })
		);
		beyond.rimPoints = beyond.rim.reduce((sum, stroke) => sum + stroke.count, 0);
		far.sky.style.width = `${2 * gate.radius * SKYLIGHT_HALF_WIDTH}px`;
		far.sky.style.height = `${2 * gate.radius}px`;

		const ratio = findPhoto(options.beyond)?.ratio ?? 1;
		beyond.width = Math.max(width, height * ratio);
		beyond.height = beyond.width / ratio;
		for (const { style } of [far.drawn, far.photo]) {
			style.width = `${beyond.width}px`;
			style.height = `${beyond.height}px`;
		}
		const density = Math.min(pixels, 1.6);
		far.drawn.width = beyond.width * density;
		far.drawn.height = beyond.height * density;
		const context = context2d(far.drawn);
		context.setTransform(density, 0, 0, density, 0, 0);
		const layBy = beyond.width;
		const show = (paths: Path[]) => {
			if (layBy !== beyond.width) return;
			beyond.drawing = new Drawing(
				context,
				scaled(paths, beyond.width / 1000).map((path) =>
					hand(path, { width: 1.5, jitter: 0.5, step: 7 })
				)
			);
			painted = '';
		};
		const byHand = planByHand(options.beyond) ?? null;
		beyond.drawing = null;
		if (byHand) show(byHand.strokes);
		else void penDrawing(options.beyond).then((found) => found && show(strokesOf(found)));
	}

	function layOut() {
		pixels = Math.min(2, devicePixelRatio || 1);
		width = view.clientWidth;
		height = view.clientHeight;
		line = new Line(height * (height < 480 ? 0.5 : 0.6));
		root.style.setProperty('--horizon', `${line.y}px`);
		pen.width = width * pixels;
		pen.height = height * pixels;
		reseed(1);
		sizeScenes();
		length = roll.offsetWidth - width;
		passage = height * 1.5;
		root.style.height = `${length + height + passage}px`;

		const stops: Stop[] = [];
		all('#work .row li:not(.all)').forEach((item, i) => {
			const x = (item.closest<HTMLElement>('.under')?.offsetLeft ?? 0) + item.offsetLeft + 2;
			const project = options.projects[i];
			if (project)
				stops.push(doodleStop(doodleFor(project), x, Math.min(1.02, height * 0.0014 + 0.02)));
		});
		for (const scene of scenes) {
			const found = drawScene(scene);
			if (found) stops.push(found);
		}
		stops.push(drawHills());
		things.forEach(drawThing);
		const arch = Math.min(300, bridge.offsetWidth * 0.62);
		stops.push(bridgeStop(bridge.offsetLeft + (bridge.offsetWidth - arch) * 0.42, arch));
		gate = placeGate(last.offsetLeft, line.y, { width, height });
		stops.push(gateStop(gate));
		if (height >= 480) drawWall(line, gate, { width, height });

		stops.sort((a, b) => a.from - b.from);
		let x = width;
		for (const place of stops) {
			line.flat(x, place.from);
			place.draw(line);
			x = Math.max(x, place.to);
		}
		line.flat(x + 12, last.offsetLeft + width + 40);

		placeBirds();
		layBoat();
		layBeyond();
		painted = '';
	}

	// ---- One frame

	/** The last section whose words have come past the middle of the window. */
	function placeNow() {
		let id = '';
		for (const section of sections) if (section.offsetLeft < position + width / 2) id = section.id;
		return id;
	}

	/** Which part of the page's scroll belongs to the paper, and how far through the skylight we are. */
	const scrolled = () => -root.getBoundingClientRect().top;

	function moveBoat(dt: number) {
		const pull = still ? 1 : 1 - Math.exp(-dt * 0.95);
		float.x += (float.goalX - float.x) * pull;
		float.y += (float.goalY - float.y) * pull;
		const bob = still ? 0 : Math.sin(clock * 1.1) * 1.3;
		if (position < width * 1.2) {
			const x = float.x - float.width / 2;
			const y = float.y - float.width * 0.37 + bob;
			const roll = still ? 0 : Math.sin(clock * 0.8) * 0.5;
			boat.style.transform = `translate(${x}px,${y}px) rotate(${roll}deg)`;
			float.drawing?.to(still ? 1 : (clock - 0.3) / 1.5);
			if (clock > 1.5 || still) boat.classList.add('wet');
		}
		return bob;
	}

	function movePen(dt: number) {
		const goal = clock < 1.7 && !still ? float.x : position + width + 40;
		// After a jump the pen picks up just out of sight instead of running all the way
		if (goal - tip > width * 1.4) tip = goal - width * 1.1;
		const gap = goal - tip;
		if (gap > 0)
			tip += still ? gap : Math.max(gap * (1 - Math.exp(-dt * 1.35)), Math.min(gap, dt * 90));
	}

	function wakePictures() {
		for (const scene of scenes) {
			if (!scene.drawing) continue;
			const middle = scene.x + scene.width * 0.5 - position;
			if (scene.since === undefined) {
				if (middle >= width * 0.92 || middle <= -width * 0.6) continue;
				scene.since = clock;
			}
			const age = clock - scene.since;
			scene.drawing.to(still ? 1 : age / 2.3);
			if (still || (age > 1.5 && scene.image.complete)) scene.element.classList.add('wet');
		}
		for (const thing of things) {
			if (!thing.drawing) continue;
			if (thing.since === undefined) {
				if (tip <= thing.x + thing.width * 0.5 || thing.x - position >= width * 0.94) continue;
				thing.since = clock;
			}
			const age = clock - thing.since;
			thing.drawing.to(still ? 1 : age / 1.9);
			if (still || age > (thing.drawing.total ? 1.1 : 0.1)) thing.element.classList.add('wet');
		}
	}

	/** Opens the skylight and, further down, takes the reader through it. Returns true while it moves. */
	function moveGate(dt: number, passed: number) {
		const ready = tip > gate.closedAt - 4;
		beyond.open = still ? Number(ready) : clamp(beyond.open + ((ready ? 1 : -1) * dt) / 1.1);
		const x = gate.x - position;
		const { y } = gate;
		const reach =
			Math.max(
				Math.hypot(x, y),
				Math.hypot(width - x, y),
				Math.hypot(x, height - y),
				Math.hypot(width - x, height - y)
			) + 10;
		const growth = ease(clamp(passed * 1.45));
		const radius = gate.radius * Math.pow(reach / gate.radius, growth);
		const zoom = radius / gate.radius;
		const near = position > gate.left - width;
		const { photo, drawn, tear, sky } = far;
		if (!near) {
			for (const element of [photo, drawn, tear, sky, gateButton])
				element.style.visibility = 'hidden';
			return { moving: false, near, zoom, x, y };
		}

		// The photograph always covers the skylight, so that no paper shows inside its rim
		const reachX = radius * SKYLIGHT_HALF_WIDTH;
		const [west, east] = [Math.max(0, x - reachX), Math.min(width, x + reachX)];
		const [head, foot] = [Math.max(0, y - radius), Math.min(height, y + radius)];
		const scale = Math.max(
			mix(isPhone() ? 0.62 : 0.7, 1, growth),
			(east - west) / beyond.width,
			(foot - head) / beyond.height
		);
		const left = clamp(
			mix(x - 0.46 * beyond.width * scale, (width - beyond.width) / 2, growth),
			east - beyond.width * scale,
			west
		);
		const top = clamp(
			mix(y - 0.4 * beyond.height * scale, (height - beyond.height) / 2, growth),
			foot - beyond.height * scale,
			head
		);
		const localX = (x - left) / scale;
		const localY = (y - top) / scale;
		photo.style.transform = drawn.style.transform = `translate(${left}px,${top}px) scale(${scale})`;
		photo.style.visibility = drawn.style.visibility = 'visible';
		const outline: string[] = [];
		for (let i = 0; i < 56; i++) {
			const [dx, dy] = rim((i / 56) * TAU, Math.max(0, (radius * 0.995) / scale));
			outline.push(`${(localX + dx).toFixed(1)}px ${(localY + dy).toFixed(1)}px`);
		}
		photo.style.clipPath = `polygon(${outline.join()})`;
		photo.style.opacity = String(step(0.08, 0.16, passed));

		// The photographed skylight comes up inside the drawn one, then clears as you go through
		const clearing = 1 - step(0.2, 0.42, passed);
		beyond.sky = clamp((beyond.age - 1.5) / 1.3) * clearing;
		sky.style.visibility = 'visible';
		sky.style.opacity = String(still ? Number(ready) * clearing : beyond.sky);
		const skyLeft = x - gate.radius * SKYLIGHT_HALF_WIDTH * zoom;
		sky.style.transform = `translate(${skyLeft}px,${y - gate.radius * zoom}px) scale(${zoom})`;

		// At the very end the photograph's lower edge turns back into lines on paper
		const at = (share: number) => (beyond.height - height) / 2 + height * share;
		drawn.style.opacity = String(step(0.78, 1, passed));
		drawn.style.maskImage = `linear-gradient(transparent ${at(0.56)}px,#000 ${at(0.78)}px,#000 ${at(0.9)}px,transparent ${at(1)}px)`;
		tear.style.opacity = String(step(0.62, 1, passed));
		tear.style.visibility = 'visible';

		let moving = beyond.open < 1;
		if (ready) {
			beyond.age += dt;
			if (beyond.age < 3.2) moving = true;
			if (beyond.drawing?.to(still ? 1 : beyond.age / 2.6)) moving = true;
		}
		Object.assign(gateButton.style, {
			visibility: ready && passed < 0.5 ? 'visible' : 'hidden',
			left: `${x - gate.radius * SKYLIGHT_HALF_WIDTH}px`,
			top: `${y - gate.radius}px`,
			width: `${gate.radius * 2 * SKYLIGHT_HALF_WIDTH}px`,
			height: `${gate.radius * 2}px`
		});
		return { moving, near, zoom, x, y };
	}

	function moveBirds(dt: number) {
		let moving = false;
		for (const bird of birds) {
			const distance = Math.hypot(bird.x + 16 - position - mouse.x, line.y - 14 - mouse.y);
			const goal = distance < 64 ? 1 : 0;
			bird.speed += ((goal - bird.height) * 38 - bird.speed * 7) * dt;
			bird.height += bird.speed * dt;
			if (Math.abs(bird.speed) > 0.01) moving = true;
		}
		return moving;
	}

	function paintLine(from: number, to: number, alpha: number) {
		for (const part of line.parts) {
			if (part.kind === 'dot') {
				if (part.x + part.radius < from || part.x - part.radius > to || part.from > tip) continue;
				paper.fillStyle = `rgba(${INK_RGB},${alpha})`;
				paper.beginPath();
				paper.arc(part.x, part.y, part.radius, 0, 7);
				paper.fill();
				continue;
			}
			const { stroke } = part;
			if (stroke.right < from || stroke.left > to || part.from > tip) continue;
			const share = clamp((tip - part.from) / Math.max(1, part.to - part.from));
			let first = 0;
			let end = Math.ceil(share * stroke.count);
			const span = stroke.right - stroke.left;
			if (stroke.count > 200 && span > width * 2) {
				// A long level stretch: only the piece in the window
				const index = (x: number) => ((x - stroke.left) / span) * stroke.count;
				first = Math.max(0, Math.floor(index(from)) - 40);
				end = Math.min(end, Math.ceil(index(to)) + 40);
			}
			ink(paper, stroke, first, end, part.alpha * alpha);
		}
	}

	function paintRim(alpha: number) {
		if (alpha <= 0.02) return;
		paper.save();
		paper.translate(gate.x, gate.y);
		let left = clamp(beyond.age / 1.7) * beyond.rimPoints;
		for (const stroke of beyond.rim) {
			if (left <= 0) break;
			ink(paper, stroke, 0, Math.min(stroke.count, Math.ceil(left)), alpha);
			left -= stroke.count;
		}
		paper.restore();
	}

	/** From the stern out to the horizon, where it becomes the line. */
	function paintWake(bob: number, alpha: number) {
		reseed(500);
		const x = float.x + float.width * 0.44;
		const y = float.y + float.width * 0.008 + bob;
		const wake = hand(
			smooth([x, y], [mix(x, width, 0.45), y + 2], [mix(x, width, 0.55), line.y], [width, line.y]),
			{ jitter: 0.7 }
		);
		const share = clamp((tip - float.x) / (width - float.x));
		ink(paper, wake, 0, Math.ceil(share * wake.count), alpha);
	}

	function paintRing(ring: Ring) {
		for (let i = 0; i < 2; i++) {
			const age = clamp((ring.age / 3.6) * 1.25 - i * 0.22);
			if (age <= 0) continue;
			const radius = 14 + (ring.size - 14) * (1 - (1 - age) ** 2.2);
			paper.strokeStyle = `rgba(${INK_RGB},${0.5 * (1 - age) ** 1.4})`;
			paper.lineWidth = 1.1;
			paper.beginPath();
			for (let q = 0; q <= 40; q++) {
				const angle = (q / 40) * TAU * 0.965 + ring.turn + i;
				const wobble = 1 + 0.035 * noise(q * 0.4 + ring.turn * 9);
				const x = ring.x + Math.cos(angle) * radius * wobble;
				const y = ring.y + Math.sin(angle) * radius * 0.19 * wobble;
				if (q) paper.lineTo(x, y);
				else paper.moveTo(x, y);
			}
			paper.stroke();
		}
	}

	function paintBird(bird: Bird, alpha: number) {
		const share = clamp((tip - bird.x - 30) / 90);
		if (share <= 0) return;
		paper.save();
		paper.translate(bird.x, line.y - 1 - bird.height * 15);
		paper.rotate(-bird.height * 0.12 * (bird.mirrored ? -1 : 1));
		for (const stroke of bird.strokes)
			ink(paper, stroke, 0, Math.ceil(share * stroke.count), alpha);
		if (share > 0.9) {
			paper.fillStyle = `rgba(${INK_RGB},${alpha})`;
			paper.beginPath();
			paper.arc(bird.eye[0], bird.eye[1], 1.15, 0, 7);
			paper.fill();
		}
		paper.restore();
	}

	let request = 0;
	let before = 0;
	function frame(now: number) {
		request = requestAnimationFrame(frame);
		const dt = Math.min(0.05, (now - before) / 1000 || 0);
		before = now;
		if (document.hidden) return;
		clock += dt;
		if (glide) {
			push(glide * dt);
			glide = Math.abs(glide) < 30 ? 0 : glide * Math.exp(-dt * 2.6);
		}
		const top = scrolled();
		if (top > length + height + passage) return;

		target = clamp(top, 0, length);
		position += (target - position) * (still ? 1 : 1 - Math.exp(-dt * 8));
		if (Math.abs(target - position) < 0.2) position = target;
		const passed = clamp((top - length) / (passage * 0.82));
		const id = placeNow();
		if (id !== place) options.onplace((place = id));

		const bob = moveBoat(dt);
		movePen(dt);
		wakePictures();
		const skylight = moveGate(dt, passed);
		if (through !== passed > 0.25) {
			through = !through;
			options.onthrough(through);
		}
		const flying = moveBirds(dt);
		rings = rings.filter((ring) => (ring.age += dt) < 3.6);

		// Nothing moved: leave the paper as it is
		const state = `${position.toFixed(1)},${tip.toFixed(1)},${passed.toFixed(4)}`;
		const afloat = position < width * 1.2;
		if (!afloat && !skylight.moving && !flying && !rings.length && state === painted) return;
		painted = state;

		roll.style.transform = `translate3d(${-position}px,0,0)`;
		paper.setTransform(pixels, 0, 0, pixels, 0, 0);
		paper.clearRect(0, 0, width, height);
		const alpha = 1 - step(0.06, 0.6, passed);
		if (alpha <= 0) return;
		paper.save();
		if (passed) {
			paper.translate(skylight.x, skylight.y);
			paper.scale(skylight.zoom, skylight.zoom);
			paper.translate(-skylight.x, -skylight.y);
		}
		paper.translate(-position, 0);
		const from = position - 60;
		const to = position + width + 60;
		paintLine(from, to, alpha);
		if (skylight.near && beyond.age && !still) paintRim(alpha * (1 - beyond.sky));
		if (position < width) paintWake(bob, alpha);
		rings.forEach(paintRing);
		for (const bird of birds) if (bird.x >= from && bird.x <= to) paintBird(bird, alpha);
		paper.restore();
	}

	// ---- Hands on it

	const behavior = (): ScrollBehavior => (still ? 'auto' : 'smooth');
	const pageTop = () => root.getBoundingClientRect().top + scrollY;

	// The page scrolls down and the paper moves sideways, a pixel for a pixel. A hand that moves
	// sideways therefore scrolls the page, too, and nobody has to know which way is right.
	const push = (by: number) => scrollBy({ top: by, behavior: 'instant' });

	view.addEventListener(
		'wheel',
		(event) => {
			glide = 0;
			const { deltaX, deltaY, deltaMode, ctrlKey } = event;
			if (ctrlKey || Math.abs(deltaX) <= Math.abs(deltaY)) return;
			// On the water a push to the left is the browser's: on many computers it means Back
			if (deltaX < 0 && scrolled() <= 0) return;
			event.preventDefault();
			push(deltaX * [1, 20, width][deltaMode]);
		},
		{ passive: false, signal }
	);

	let finger: { id: number; x: number; time: number; speed: number; pulling: boolean } | null =
		null;
	view.addEventListener(
		'pointerdown',
		({ pointerType, isPrimary, pointerId, clientX, timeStamp }) => {
			glide = 0;
			finger =
				pointerType === 'touch' && isPrimary
					? { id: pointerId, x: clientX, time: timeStamp, speed: 0, pulling: false }
					: null;
		},
		{ signal }
	);
	view.addEventListener(
		'pointermove',
		({ pointerId, clientX, timeStamp }) => {
			if (finger?.id !== pointerId) return;
			const by = finger.x - clientX;
			if (!finger.pulling && Math.abs(by) < 6) return;
			const speed = (by / Math.max(4, timeStamp - finger.time)) * 1000;
			finger.speed = finger.pulling ? mix(finger.speed, speed, 0.5) : speed;
			finger.pulling = true;
			finger.x = clientX;
			finger.time = timeStamp;
			push(by);
		},
		{ signal }
	);
	view.addEventListener(
		'pointerup',
		({ timeStamp }) => {
			if (finger?.pulling && timeStamp - finger.time < 90 && !still) glide = finger.speed;
			finger = null;
		},
		{ signal }
	);
	// The finger went up or down after all, and the browser took over
	view.addEventListener('pointercancel', () => (finger = null), { signal });

	addEventListener(
		'keydown',
		(event) => {
			const way = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
			if (!way || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
			if ((event.target as Element).closest('dialog, input, textarea, select')) return;
			const top = scrolled();
			if (top < 0 || top > length + passage) return;
			event.preventDefault();
			push(way * 90);
		},
		{ signal }
	);

	shore.addEventListener(
		'click',
		(event) => {
			if ((event.target as Element).closest('button, a')) return;
			const x = event.clientX + position;
			const y = event.clientY - view.getBoundingClientRect().top;
			rings.push({ x, y, age: 0, size: width < 700 ? 70 : 120, turn: random(x) * 6 });
			const [low, high] = isPhone() ? [0.24, 0.62] : [0.2, 0.74];
			float.goalX = clamp(x, width * low, width * high);
			float.goalY = clamp(y, height * 0.3, height * 0.82);
			options.onpress();
		},
		{ signal }
	);
	view.addEventListener(
		'pointermove',
		(event) => {
			if (event.pointerType !== 'mouse') return;
			mouse.x = event.clientX;
			mouse.y = event.clientY - view.getBoundingClientRect().top;
		},
		{ signal }
	);
	gateButton.addEventListener(
		'click',
		() => scrollTo({ top: pageTop() + length + passage, behavior: behavior() }),
		{ signal }
	);
	// The browser may move the window itself to reach a focused element or a link's target; the page does that here
	view.addEventListener('scroll', () => view.scrollTo(0, 0), { signal });
	roll.addEventListener(
		'focusin',
		(event) => {
			const element = event.target as HTMLElement;
			view.scrollTo(0, 0);
			const { left, right } = element.getBoundingClientRect();
			if (element.matches(':focus-visible') && (left < 0 || right > width))
				scrollTo({ top: pageTop() + clamp(left + position - width * 0.25, 0, length) });
		},
		{ signal }
	);

	let size = '';
	/** On a phone the height changes whenever the address bar hides; that is no reason to start over. */
	const sizeNow = () => `${innerWidth}${isPhone() ? '' : `×${innerHeight}`}`;
	const refresh = () => {
		if (sizeNow() === size) return;
		size = sizeNow();
		layOut();
	};
	addEventListener('resize', refresh, { signal });
	refresh();
	const layAgain = () => {
		if (!signal.aborted) layOut();
	};
	void document.fonts.ready.then(layAgain);
	void Promise.all(plans).then((changed) => changed.some(Boolean) && layAgain());
	request = requestAnimationFrame(frame);

	return {
		/** Move along the paper to one of its sections. Returns false when it is not on the paper. */
		goTo(id: string, instantly = false) {
			const section = roll.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
			if (!section) return false;
			const lead = width * (isPhone() ? 0.26 : 0.16);
			glide = 0;
			scrollTo({
				top: pageTop() + clamp(section.offsetLeft - lead, 0, length),
				behavior: instantly ? 'instant' : behavior()
			});
			if (instantly) this.settle();
			return true;
		},
		/** Be where the page is scrolled to at once, without gliding there. */
		settle() {
			position = target = clamp(scrolled(), 0, length);
			if (position > 0) clock = Math.max(clock, 1.7);
		},
		destroy() {
			stop.abort();
			cancelAnimationFrame(request);
		}
	};
}

export type Roll = ReturnType<typeof mountRoll>;
