import { doodleFor } from './doodles';
import { clamp, ease, noise } from './math';
import { Drawing, hand, INK_RGB, type Path } from './pen';

/** Draws the line across a project's sheet, with the project's own drawing in it. Returns a stop function. */
export function drawProject(
	canvas: HTMLCanvasElement,
	project: { title: string; pen?: string },
	still: boolean
) {
	const context = canvas.getContext('2d');
	const { clientWidth: width, clientHeight: height } = canvas;
	if (!context || !width) return () => {};
	const pixels = Math.min(2, devicePixelRatio || 1);
	canvas.width = width * pixels;
	canvas.height = height * pixels;
	context.setTransform(pixels, 0, 0, pixels, 0, 0);

	const small = innerWidth <= 700;
	const doodle = doodleFor(project);
	const scale = small ? height / 92 : Math.min(width * 0.0031, height * 0.0066);
	const left = small ? (width - 100 * scale) / 2 : width * 0.085;
	const y = height - (small ? 6 : 26);
	const place = (path: Path) =>
		path.map((value, i) => (i % 2 ? y - value * scale : left + value * scale));
	const breath = (x: number) => y + noise(x * 0.006) * 1.6;

	const line: Path = [-20, y];
	for (let x = 0; x < left; x += 60) line.push(x, breath(x));
	line.push(...place(doodle.line));
	for (let x = left + 100 * scale + 60; x < width + 40; x += 60) line.push(x, breath(x));
	line.push(width + 40, y);
	const drawing = new Drawing(context, [
		hand(line, { width: 1.5, step: 4, taper: false }),
		...(doodle.extra ?? []).map((path) => hand(place(path), { width: 1.3, jitter: 0.7, step: 4 }))
	]);

	let request = 0;
	const start = performance.now();
	const frame = (now: number) => {
		const age = Math.max(0, now - start) / 1000;
		if (drawing.to(still ? 1 : ease(clamp(age / 1.7)))) {
			request = requestAnimationFrame(frame);
			return;
		}
		context.fillStyle = `rgb(${INK_RGB})`;
		for (const [dx, dy] of doodle.dots ?? []) {
			context.beginPath();
			context.arc(left + dx * scale, y - dy * scale, 2.6 + scale * 0.4, 0, 7);
			context.fill();
		}
	};
	request = requestAnimationFrame(frame);
	return () => cancelAnimationFrame(request);
}
