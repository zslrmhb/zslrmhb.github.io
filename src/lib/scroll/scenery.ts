import { ease, mix, TAU } from './math';
import type { Doodle } from './doodles';
import type { Line, Stop } from './line';
import type { Path } from './pen';

type Size = { width: number; height: number };

/** Put a drawing (0 to 100 wide, height upwards) on the line at `x`. */
const place = (path: Path, x: number, y: number, scale: number) =>
	path.map((value, i) => (i % 2 ? y - value * scale : x + value * scale));

/** The line makes a drawing on its way past, such as the one above each project. */
export function doodleStop(doodle: Doodle, x: number, scale: number): Stop {
	const to = x + 100 * scale;
	return {
		from: x,
		to,
		draw(line) {
			line.add(place(doodle.line, x, line.y, scale), x, to, {
				width: 1.35,
				jitter: 0.8,
				step: 4,
				taper: false
			});
			doodle.extra?.forEach((path, i) =>
				line.add(place(path, x, line.y, scale), to + i * 14, to + 40 + i * 14, {
					width: 1.15,
					jitter: 0.6,
					step: 4
				})
			);
			doodle.dots?.forEach(([dx, dy]) =>
				line.dot(x + dx * scale, line.y - dy * scale, 2.6, x + 130 * scale)
			);
		}
	};
}

/**
 * Mountains: the line climbs a foothill, follows the real ridge in the photograph and comes down
 * again. Returns where the photograph goes and the outline it is cut along.
 */
export function mountains(ridge: Path, x: number, width: number, y: number, view: Size) {
	const RATIO = 0.35;
	const imageWidth = Math.min(width * 0.76, view.height * 1.2, (y - 64) / RATIO);
	const imageLeft = x + (width - imageWidth) / 2;
	const imageTop = y - RATIO * imageWidth;
	const scale = imageWidth / 1000;

	const crest: Path = [];
	for (let i = 0; i < ridge.length; i += 2)
		if (ridge[i] >= 125 && ridge[i] <= 872)
			crest.push(imageLeft + ridge[i] * scale, imageTop + ridge[i + 1] * scale);
	const [startX, startY] = crest;
	const [endX, endY] = crest.slice(-2);

	const path: Path = [];
	for (const [t, height] of [
		[0, 0],
		[0.16, 0.05],
		[0.33, 0.17],
		[0.47, 0.36],
		[0.6, 0.46],
		[0.7, 0.62],
		[0.8, 0.8],
		[0.9, 0.86]
	])
		path.push(mix(x, startX, t), mix(y, startY, height));
	path.push(...crest);
	for (const [t, height] of [
		[0.1, 0.84],
		[0.2, 0.73],
		[0.31, 0.68],
		[0.42, 0.48],
		[0.55, 0.3],
		[0.7, 0.2],
		[0.85, 0.06],
		[1, 0]
	])
		path.push(mix(endX, x + width, t), mix(y, endY, height));

	const corners: string[] = [];
	const corner = (px: number, py: number) => corners.push(`${px.toFixed(1)}px ${py.toFixed(1)}px`);
	for (let i = 0; i < path.length; i += 2) corner(path[i] - imageLeft, path[i + 1] - imageTop);
	corner(x + width - imageLeft, imageWidth);
	corner(x - imageLeft, imageWidth);

	const stop: Stop = {
		from: x,
		to: x + width,
		draw(line) {
			line.add(path, x, x + width, { width: 1.45, jitter: 0.7, step: 5, taper: false });
			pavilion(line, x + width, Math.max(17, view.height * 0.026), width);
		}
	};
	return {
		stop,
		image: { left: imageLeft - x, top: imageTop, width: imageWidth, height: RATIO * imageWidth },
		outline: `polygon(${corners.join()})`
	};
}

/** A small pavilion where the mountain ends. */
function pavilion(line: Line, end: number, unit: number, width: number) {
	const x = end + unit * 1.6;
	const part = (path: Path, pen: number, jitter = 0.3) =>
		line.add(
			path.map((value, i) => (i % 2 ? line.y - value * unit : x + value * unit)),
			end - width * 0.05,
			end + width * 0.05,
			{ width: pen, jitter, step: 3 }
		);
	/* prettier-ignore */
	part([-1.25,1.45,-.8,1.36,-.35,1.62,0,2.15,0,2.15,.35,1.62,.8,1.36,1.25,1.45], 1.2);
	part([-0.95, 1.36, 0, 1.28, 0.95, 1.36], 1);
	for (const post of [-0.68, -0.24, 0.24, 0.68]) part([post, 1.3, post, 0.02], 0.9, 0.2);
	part([-0.85, 0.02, 0.85, 0.02], 1);
	part([0, 2.15, 0, 2.45], 1.3, 0.1);
}

/** A bridge: half an arch above the line, half in the water. */
export function bridgeStop(x: number, width: number): Stop {
	const end = x + width;
	const height = width * 0.27;
	return {
		from: x,
		to: end,
		draw(line) {
			const at = (path: Path) =>
				path.map((value, i) => (i % 2 ? line.y - value * height : x + value * width));
			/* prettier-ignore */
			line.add(at([0,0,.08,.12,.22,.55,.38,.9,.5,1,.62,.9,.78,.55,.92,.12,1,0]), x, end, {
				width: 1.45, jitter: .8, taper: false
			});

			const radius = width * 0.18;
			const arc = (from: number, to: number) => {
				const path: Path = [];
				for (let i = 0; i <= 16; i++) {
					const angle = mix(from, to, i / 16);
					path.push(x + width / 2 + Math.cos(angle) * radius, line.y - Math.sin(angle) * radius);
				}
				return path;
			};
			line.add(arc(Math.PI, 0), end, end + 60, { width: 1.25, jitter: 0.6 });
			const reflection = arc(TAU - 0.12, Math.PI + 0.12);
			line.add(reflection, end, end + 60, { width: 0.95, alpha: 0.42, jitter: 1.2 });

			for (let i = 1; i < 10; i++) {
				const t = 0.12 + i * 0.076;
				const rise =
					t < 0.5 ? mix(0.12, 1, ease((t - 0.08) / 0.42)) : mix(1, 0.12, ease((t - 0.5) / 0.42));
				line.add(at([t, rise, t, rise + 0.2]), end + i * 8, end + 30 + i * 8, {
					width: 1,
					jitter: 0.3,
					step: 3
				});
			}
			/* prettier-ignore */
			line.add(at([.17,.55,.3,.94,.42,1.14,.5,1.19,.58,1.14,.7,.94,.83,.55]), end + 40, end + 120, {
				width: 1, jitter: .6
			});
			const ripple = { width: 0.9, alpha: 0.45 };
			line.add(at([0.2, -0.32, 0.42, -0.3]), end + 60, end + 100, ripple);
			line.add(at([0.5, -0.52, 0.78, -0.5]), end + 70, end + 110, ripple);
			line.add(at([-0.1, -0.2, 0.08, -0.22]), end + 70, end + 110, ripple);
		}
	};
}

/** The skylight's rim is a slightly tilted ellipse, measured in the photograph, in half-heights. */
const RIM = { across: 1.11375, down: 0.99529, tilt: 0.19527 };
export const SKYLIGHT_HALF_WIDTH = 1.10952;

export function rim(angle: number, radius: number): [number, number] {
	const u = RIM.across * Math.cos(angle) * radius;
	const v = RIM.down * Math.sin(angle) * radius;
	return [
		u * Math.cos(RIM.tilt) - v * Math.sin(RIM.tilt),
		u * Math.sin(RIM.tilt) + v * Math.cos(RIM.tilt)
	];
}

export type Gate = {
	/** Where the last screen of the scroll begins. */
	left: number;
	radius: number;
	x: number;
	y: number;
	/** The skylight is open once the pen has come this far. */
	closedAt: number;
};

export function placeGate(left: number, y: number, view: Size): Gate {
	const low = view.height < 480;
	const radius = low
		? view.height * 0.2
		: Math.min(view.height * 0.192, view.width * 0.33, (y - 150) / 2);
	const x = left + view.width * 0.5;
	return { left, radius, x, y: y - radius, closedAt: x + view.width * 0.3 };
}

/** The end of the line: it runs once around the rim of the skylight and closes. */
export function gateStop({ x, y, radius, closedAt }: Gate): Stop {
	const lowest = Math.atan2(RIM.down * Math.cos(RIM.tilt), RIM.across * Math.sin(RIM.tilt));
	const from = x + rim(lowest, radius)[0] - 60;
	return {
		from,
		to: from,
		draw(line) {
			const path: Path = [from, line.y, from + 36, line.y];
			for (let i = 0; i <= 44; i++) {
				// The end overlaps the beginning a little, just outside it
				const overlap = i > 41 ? (0.008 * (i - 41)) / 3 : 0;
				const [dx, dy] = rim(lowest - (i / 44) * (TAU + 0.1), radius * (1 + overlap));
				path.push(x + dx, y + dy);
			}
			line.add(path, from, closedAt, { width: 1.6, jitter: 0.35, taper: false });
		}
	};
}

/** The garden wall around the skylight, with its roof tiles. */
export function drawWall(line: Line, gate: Gate, view: Size) {
	const left = gate.x - Math.min(view.width * 0.4, gate.radius * 2.3);
	const right = gate.left + view.width + 40;
	const top = Math.max(view.height * 0.125, 92, gate.y - gate.radius - view.height * 0.12);
	const at = (share: number) => gate.left + view.width * share;
	const corner = { width: 1.2, jitter: 0.7 };

	line.add([left, line.y, left + 1, top + 34], left, left + view.width * 0.1, corner);
	/* prettier-ignore */
	line.add([left-30,top+14, left-14,top+19, left+10,top+17, left+80,top+16, mix(left,right,.5),top+17, right,top+16], left, at(0.72), {
		width: 1.5, jitter: 1, taper: false
	});
	line.add([left - 6, top + 33, left + 80, top + 32, right, top + 33], left, at(0.76), {
		width: 1,
		jitter: 0.8
	});
	/* prettier-ignore */
	line.add([left-30,top+14, left-34,top+5, left-28,top-4], left, left + 60, corner);
	line.add([left - 8, top + 6, left + 60, top + 3, right, top + 3], left, at(0.74), {
		width: 1.1,
		jitter: 0.8
	});

	const tiles = Math.floor((right - left) / 15);
	for (let i = 0; i < tiles; i++) {
		const x = left + 4 + i * 15;
		const from = mix(left + 60, at(0.8), i / tiles);
		/* prettier-ignore */
		line.add([x,top+20, x+2,top+27, x+7,top+30, x+12,top+27, x+14,top+20], from, from + 20, {
			width: .95, jitter: .4, step: 3
		});
		line.add([x + 7, top + 5, x + 7, top + 14], from, from + 20, {
			width: 0.8,
			jitter: 0.3,
			step: 3,
			alpha: 0.6
		});
	}
}
