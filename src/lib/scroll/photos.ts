import list from '../../data/album.json';
import {
	groupColours,
	groupSeasons,
	groupYears,
	smallPhoto,
	type AlbumPhoto,
	type PhotoGroup
} from './album';
import { seasonOf } from './dates';
import type { PenDrawing } from './trace.js';

/** Every photo, newest first. */
export const PHOTOS: AlbumPhoto[] = list;
const byId = new Map(PHOTOS.map((photo) => [photo.id, photo]));
export const findPhoto = (id: string) => byId.get(id);

const season = groupSeasons(PHOTOS);
export const HILLS = { season, year: groupYears(season), colour: groupColours(PHOTOS) };

/** The ways in which the reader can pile up the hills, and so the ways to go through the album. */
export type Arrangement = 'season' | 'colour';
/** With less room than this a season would be a spike and not a hill. */
const NARROWEST = 60;
/** The hills for a line of this width: one for every season, or for every year once there are too many. */
export const hillsOn = (width: number, by: Arrangement): PhotoGroup[] =>
	by === 'season' && width < HILLS.season.length * NARROWEST ? HILLS.year : HILLS[by];

type Drawings = Record<string, PenDrawing>;
const files = new Map<string, Promise<Drawings>>();
const drawings = new Map<string, Promise<PenDrawing | null>>();

/** Drawings are kept in one file per season. A photo without one is drawn here, by the same program. */
async function loadDrawing(photo: AlbumPhoto): Promise<PenDrawing> {
	const season = seasonOf(photo.date);
	const file =
		files.get(season) ??
		fetch(`/scroll/pen/${season}.json`)
			.then((response): Drawings | Promise<Drawings> => (response.ok ? response.json() : {}))
			.catch((): Drawings => ({}));
	files.set(season, file);
	const saved = (await file)[photo.id];
	if (saved) return saved;
	const [{ drawImage }, response] = await Promise.all([
		import('./trace.js'),
		fetch(smallPhoto(photo))
	]);
	return drawImage(await createImageBitmap(await response.blob()));
}

export function penDrawing(id: string) {
	const known = drawings.get(id);
	if (known) return known;
	const photo = findPhoto(id);
	const drawing = photo ? loadDrawing(photo).catch(() => null) : Promise.resolve(null);
	drawings.set(id, drawing);
	return drawing;
}

/** Strokes with every point written out. */
export const strokesOf = (drawing: PenDrawing) =>
	drawing.l.map((stroke) => {
		const path = stroke.slice(0, 2);
		for (let i = 2; i < stroke.length; i++) path.push(path[i - 2] + stroke[i]);
		return path;
	});
