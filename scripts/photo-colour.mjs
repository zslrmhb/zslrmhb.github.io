// The one colour that stands for a photograph when it is seen from far away.

const GROUPS = 6;

/** Oklab: how light a colour is, green to red, and blue to yellow, in steps that look even to the eye. */
function toLab(rgb) {
	const [r, g, b] = rgb.map((value) => {
		const v = value / 255;
		return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	});
	const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0514 * b);
	const m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b);
	const s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
	return [
		0.2105 * l + 0.7936 * m - 0.0041 * s,
		1.978 * l - 2.4286 * m + 0.4506 * s,
		0.0259 * l + 0.7828 * m - 0.8087 * s
	];
}
const distance = (p, q) => Math.hypot(p[0] - q[0], 1.7 * (p[1] - q[1]), 1.7 * (p[2] - q[2]));

/**
 * Sorts the pixels into a few colours and picks the one people would name: the larger the better, but
 * something vivid counts for more than grey of the same size.
 * @param {Uint8Array} rgb red, green and blue of every pixel, one after the other
 */
export function mainColour(rgb) {
	const pixels = Array.from({ length: Math.floor(rgb.length / 3) }, (_, i) => {
		const colour = [rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]];
		return { colour, lab: toLab(colour) };
	});

	// Begin with colours that lie far apart, so that a small vivid part gets a group of its own
	let centres = [pixels[Math.floor(pixels.length / 2)].lab];
	while (centres.length < GROUPS) {
		const alone = ({ lab }) => Math.min(...centres.map((centre) => distance(lab, centre)));
		centres.push(pixels.reduce((a, b) => (alone(b) > alone(a) ? b : a)).lab);
	}
	const average = (group, key) =>
		[0, 1, 2].map((i) => group.reduce((sum, pixel) => sum + pixel[key][i], 0) / group.length);
	let groups = [];
	for (let round = 0; round < 8; round++) {
		groups = centres.map(() => []);
		for (const pixel of pixels) {
			const away = centres.map((centre) => distance(pixel.lab, centre));
			groups[away.indexOf(Math.min(...away))].push(pixel);
		}
		centres = groups.map((group, i) => (group.length ? average(group, 'lab') : centres[i]));
	}

	const weight = (group) => {
		const share = group.length / pixels.length;
		if (share < 0.02) return 0;
		const [, a, b] = average(group, 'lab');
		return share ** 0.4 * (0.02 + Math.hypot(a, b));
	};
	const main = groups.reduce((best, group) => (weight(group) > weight(best) ? group : best));
	const hex = (value) => Math.round(value).toString(16).padStart(2, '0');
	return `#${average(main, 'colour').map(hex).join('')}`;
}
