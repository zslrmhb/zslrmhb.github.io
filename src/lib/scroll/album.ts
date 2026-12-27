import { formatMonth, seasonOf, type SeasonName } from './dates.ts';
import { SEASONS, type SeasonStyle } from './words.ts';

/** One line of src/data/album.json, which scripts/draw-photos.mjs writes. */
export type AlbumPhoto = {
	id: string;
	alt: string;
	/** The day it was posted, as 2026-12-14. */
	date: string;
	/** Width over height. */
	ratio: number;
	/** True when a camera app's border was cut off, so the site's normal sizes do not match. */
	trimmed: boolean;
	post: string;
};

export type Season = SeasonStyle & {
	/** Such as 2026-winter; also the name of its file of pen drawings. */
	key: string;
	year: string;
	label: string;
	photos: AlbumPhoto[];
};

export const smallPhoto = ({ id, trimmed }: Pick<AlbumPhoto, 'id' | 'trimmed'>) =>
	trimmed ? `/scroll/photos/${id}-900.webp` : `/ig/${id}-960.webp`;
export const largePhoto = (id: string) => `/scroll/photos/${id}.webp`;
export const describe = (photo: AlbumPhoto) =>
	photo.alt || `Photograph from ${formatMonth(photo.date)}`;

/** The photo `by` places along. Found by its id, because Svelte hands state back as a copy. */
export function beside(photos: AlbumPhoto[], { id }: AlbumPhoto, by: number) {
	const at = photos.findIndex((photo) => photo.id === id);
	return photos[(at + by + photos.length) % photos.length];
}

/**
 * Photos by season, newest first. Names, verses and drawings are dealt out from the oldest season
 * up, so a new season never changes the ones before it.
 */
export function groupSeasons(photos: AlbumPhoto[]): Season[] {
	const groups = new Map<string, AlbumPhoto[]>();
	for (const photo of photos) {
		const key = seasonOf(photo.date);
		groups.set(key, [...(groups.get(key) ?? []), photo]);
	}

	const used = new Map<SeasonName, number>();
	const byAge = [...groups].sort(([, a], [, b]) => (a[0].date < b[0].date ? -1 : 1));
	return byAge
		.map(([key, group]) => {
			const [year, name] = key.split('-') as [string, SeasonName];
			const turn = used.get(name) ?? 0;
			used.set(name, turn + 1);
			const intoNextYear =
				name === 'winter' && group.some((photo) => photo.date.slice(0, 4) > year);
			const title = name[0].toUpperCase() + name.slice(1);
			const end = intoNextYear ? `–${String(Number(year) + 1).slice(2)}` : '';
			return {
				key,
				year,
				label: `${title} ${year}${end}`,
				photos: group,
				...SEASONS[name][turn % SEASONS[name].length]
			};
		})
		.reverse();
}

/** Links to the seasons: the two newest years by season, earlier ones by year once there are many. */
export function seasonMenu(seasons: Season[]) {
	const all = seasons.map(({ key, label }) => ({ key, label }));
	if (seasons.length <= 10) return all;
	const years = [...new Set(seasons.map((season) => season.year))];
	const recent = all.filter((_, i) => years.indexOf(seasons[i].year) < 2);
	const earlier = years.slice(2).map((year) => ({
		key: seasons.find((season) => season.year === year)?.key ?? '',
		label: year
	}));
	return [...recent, ...earlier];
}

/** The newest seasons show up to 24 photos, earlier ones their first 3; the rest unfold when asked. */
const RECENT = 8;
const FULL = 24;
const FEW = 3;
const ROWS_WIDE = [2, 3, 1, 4, 2, 3, 3, 4];
const ROWS_NARROW = [1, 2, 1, 1, 2];
const HEIGHTS_WIDE = ['56svh', '43svh', '33svh', '26svh'];

export type AlbumRow = { height: string; photos: AlbumPhoto[] };

/** How a season's photos are laid out: never the same row twice running. `index` counts from the newest. */
export function layRows(
	photos: AlbumPhoto[],
	{
		index,
		seasons,
		narrow,
		open
	}: { index: number; seasons: number; narrow: boolean; open: boolean }
): { rows: AlbumRow[]; hidden: number } {
	const pattern = narrow ? ROWS_NARROW : ROWS_WIDE;
	const limit = index < RECENT ? FULL : FEW;
	// Two photos too many are simply shown
	const cut = !open && photos.length > limit + 2;
	const end = cut ? limit : photos.length;
	let turn = cut && limit === FEW && !narrow ? 1 : seasons - index - 1;
	const rows: AlbumRow[] = [];
	for (let i = 0; i < end; ) {
		let count = Math.min(pattern[turn++ % pattern.length], end - i);
		// No photo is left alone on a last row
		if (end - i - count === 1 && count < 3 && !narrow) count++;
		const height = narrow ? (count > 1 ? '34svh' : '46svh') : HEIGHTS_WIDE[count - 1];
		rows.push({ height, photos: photos.slice(i, i + count) });
		i += count;
	}
	return { rows, hidden: photos.length - end };
}
