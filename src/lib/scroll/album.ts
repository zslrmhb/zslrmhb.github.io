import { formatMonth, seasonOf, type SeasonName } from './dates.ts';
import { COLOURS, SEASONS, type ColourName, type SeasonStyle } from './words.ts';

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
	/** The one colour that stands for it from far away, such as #3588a9. */
	colour: string;
	post: string;
};

/** Photos that belong together: a hill in the range. */
export type PhotoGroup = { key: string; label: string; year?: string; photos: AlbumPhoto[] };

/** A part of the album. Its key is such as 2026-winter, also the name of its file of pen drawings. */
export type Season = SeasonStyle & PhotoGroup & { year: string };

export const smallPhoto = ({ id, trimmed }: Pick<AlbumPhoto, 'id' | 'trimmed'>) =>
	trimmed ? `/scroll/photos/${id}-900.webp` : `/ig/${id}-960.webp`;
export const largePhoto = (id: string) => `/scroll/photos/${id}.webp`;
export const describe = (photo: AlbumPhoto) =>
	photo.alt || `Photograph from ${formatMonth(photo.date)}`;

/** The photograph so many steps on from this one. Past the ends of the album there is none. */
export const beside = (photos: AlbumPhoto[], id: string, step: number): AlbumPhoto | undefined =>
	photos[photos.findIndex((photo) => photo.id === id) + step];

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

/** The same photos by year, each under the key of its newest season. A winter belongs to the year it began in. */
export const groupYears = (seasons: Season[]): PhotoGroup[] =>
	[...new Set(seasons.map(({ year }) => year))].map((year) => {
		const own = seasons.filter((season) => season.year === year);
		return { key: own[0].key, label: year, year, photos: own.flatMap(({ photos }) => photos) };
	});

/** Grey and very dark photos are black or white. In the others the hue decides. */
export function colourOf(hex: string): ColourName {
	const [red, green, blue] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
	const high = Math.max(red, green, blue);
	const low = Math.min(red, green, blue);
	const vivid = high - low;
	if (vivid < 26 || high < 44) return high + low > 280 ? 'white' : 'black';
	const sixth =
		high === red
			? (green - blue) / vivid
			: high === green
				? 2 + (blue - red) / vivid
				: 4 + (red - green) / vivid;
	const hue = (60 * sixth + 360) % 360;
	if (hue < 16 || hue >= 310) return 'red';
	return hue < 72 ? 'yellow' : 'blue';
}
const lightness = ({ colour }: AlbumPhoto) =>
	[1, 3, 5].reduce(
		(sum, i, channel) => sum + parseInt(colour.slice(i, i + 2), 16) * [3, 6, 1][channel],
		0
	);

/** The same photos by colour, from light to dark. */
export const groupColours = (photos: AlbumPhoto[]): PhotoGroup[] =>
	(Object.keys(COLOURS) as ColourName[])
		.map((key) => ({
			key,
			label: COLOURS[key].meaning,
			photos: photos
				.filter((photo) => colourOf(photo.colour) === key)
				.sort((a, b) => lightness(b) - lightness(a))
		}))
		.filter((group) => group.photos.length);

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

/** About how much room a word of the brush font takes, with a gap after it. */
const roomFor = (label: string) => label.length * 9.4 + 14;

/** Links below the hills: the name of each while there is room for all, and then only years. */
export function menuBelow(hills: PhotoGroup[], middles: number[]) {
	const all = hills.map(({ key, label, year = '' }, i) => ({ key, label, year, x: middles[i] }));
	const clear = (a: (typeof all)[number], b: (typeof all)[number]) =>
		b.x - a.x >= (roomFor(a.label) + roomFor(b.label)) / 2;
	if (all.every((item, i) => !i || clear(all[i - 1], item))) return all;
	const menu: typeof all = [];
	for (const year of new Set(all.map((item) => item.year))) {
		const own = all.filter((item) => item.year === year);
		const x = own.reduce((sum, item) => sum + item.x, 0) / own.length;
		const item = { ...own[0], label: year, x };
		const before = menu.at(-1);
		if (!before || clear(before, item)) menu.push(item);
	}
	return menu;
}

/** The newest seasons show up to 24 photos, earlier ones their first 3; the rest unfold when asked. */
const RECENT = 8;
const FULL = 24;
const FEW = 3;
const ROWS_WIDE = [2, 3, 1, 4, 2, 3, 3, 4];
const ROWS_NARROW = [1, 2, 1, 1, 2];
const HEIGHTS_WIDE = ['56svh', '43svh', '33svh', '26svh'];

export type AlbumRow = { height: string; photos: AlbumPhoto[]; small?: boolean };

/**
 * How a season's photos are laid out: never the same row twice running, and what goes beyond a full
 * season as small prints, all together. `index` counts from the newest.
 */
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
	const shown = cut ? limit : photos.length;
	const end = shown > FULL + 2 ? FULL : shown;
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
	if (shown > end)
		rows.push({
			height: narrow ? '10svh' : '14svh',
			photos: photos.slice(end, shown),
			small: true
		});
	return { rows, hidden: photos.length - shown };
}
