import extra from './ink/scenes.json';
import type { Path } from './pen';
import { strokesOf } from './photos';
import type { PenDrawing } from './trace.js';

/**
 * How a photograph sits on the line. Its own horizon lies on it; one without a horizon stands on it.
 * Everything but `height` is measured in the photograph's own size.
 */
export type ScenePlan = {
	/** Height on the scroll, as a share of the window. */
	height: number;
	/** Where the line meets the picture: 0 at its top, 1 at its bottom. */
	horizon: number;
	/** Room for pen lines outside the picture: left, top, right, bottom, in widths. */
	room: [number, number, number, number];
	/** Where the drawing stands in for the line: start and end, in widths. */
	inPlaceOfLine: [number, number] | null;
	/** In thousandths of the width. */
	strokes: Path[];
};

const EXTRA_STROKES = extra as Record<string, Path[]>;

/** A few pictures carry extra pen lines, drawn by hand on top of what the program finds. */
/* prettier-ignore */
const BY_HAND: Record<string, Omit<ScenePlan, 'strokes'>> = {
	portrait: { height: .5, horizon: 1, room: [.02,.02,.02,.02], inPlaceOfLine: null },
	'17879754102605413': { height: .4, horizon: .66, room: [.16,.02,.02,.02], inPlaceOfLine: [0,1] },
	'17866066497422193': { height: .47, horizon: 1, room: [.15,.1,.19,.02], inPlaceOfLine: null },
	'18099506584515798': { height: .42, horizon: .576, room: [.42,.02,.42,.02], inPlaceOfLine: [-.4,1.4] },
	'18281700919263067': { height: .46, horizon: .737, room: [.21,.02,.21,.02], inPlaceOfLine: [0,1] },
	'18355986793152432': { height: .46, horizon: .542, room: [.02,.02,.3,.02], inPlaceOfLine: [0,1.285] },
	'17882217096567796': { height: .46, horizon: .243, room: [.66,.08,.14,.02], inPlaceOfLine: [-.64,1] }
};

export function planByHand(id: string): ScenePlan | null {
	const plan = BY_HAND[id];
	const strokes = EXTRA_STROKES[id === 'portrait' ? 'me' : id];
	return plan && strokes ? { ...plan, strokes } : null;
}

/** The same, for any other photograph, from its drawing alone. */
export function planFrom(drawing: PenDrawing | null, ratio: number): ScenePlan {
	if (!drawing)
		return {
			height: 0.46,
			horizon: 1,
			room: [0.02, 0.02, 0.02, 0.02],
			inPlaceOfLine: null,
			strokes: []
		};
	const horizon = drawing.z ?? 1;
	const hasHorizon = drawing.z !== null;
	// Next to the line itself, a second line would only blur it
	const beyond = drawing.e.filter(
		(line) => !hasHorizon || Math.abs(line[1] - horizon * drawing.h) > 24
	);
	const reach = (measure: (line: number[]) => number) =>
		Math.max(0, ...beyond.map((line) => measure(line) / 1000)) + 0.02;
	return {
		height: ratio < 0.9 ? 0.54 : 0.46,
		horizon,
		room: [
			reach((line) => -line[4]),
			reach((line) => -line[5]),
			reach((line) => line[4] - 1000),
			reach((line) => line[5] - drawing.h)
		],
		inPlaceOfLine: hasHorizon ? [0, 1] : null,
		strokes: [...strokesOf(drawing), ...beyond]
	};
}
