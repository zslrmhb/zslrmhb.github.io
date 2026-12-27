import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { readingLine } from '../src/lib/blog/toc.ts';
import {
	beside,
	colourOf,
	groupColours,
	groupSeasons,
	groupYears,
	layRows,
	menuBelow,
	seasonMenu
} from '../src/lib/scroll/album.ts';
import { endOf, formatMonth, formatSpan, seasonOf, yearOf } from '../src/lib/scroll/dates.ts';
import { DOODLES, figure } from '../src/lib/scroll/doodles.ts';
import { COLOURS, NAME, QUOTE, SEASONS, WORDS } from '../src/lib/scroll/words.ts';

const photo = (id, date, colour = '#3588a9') => ({
	id,
	alt: '',
	date,
	ratio: 1.5,
	trimmed: false,
	colour,
	post: ''
});
const many = (count, date) => Array.from({ length: count }, (_, i) => photo(`${date}-${i}`, date));

test('writes dates the way the scroll shows them', () => {
	assert.equal(formatSpan('Feb 2024 - March 2024'), 'Feb – Mar 2024');
	assert.equal(formatSpan('Dec 2022 - Jan 2023'), 'Dec 2022 – Jan 2023');
	assert.equal(formatSpan('April 2023'), 'Apr 2023');
	assert.equal(formatSpan('Sep 2024 - Present'), 'Sep 2024 – Present');
	assert.equal(formatMonth('2026-12-14'), 'Dec 2026');
	assert.equal(yearOf('Jan 2023 - Apr 2024'), '2024');
});

test('orders by the end of a span, with something still going on first', () => {
	const spans = ['Nov 2020 - March 2024', 'June 2026 - Aug 2026', 'Jan 2025 - Present'];
	assert.deepEqual(
		spans.sort((a, b) => endOf(b) - endOf(a)),
		['Jan 2025 - Present', 'June 2026 - Aug 2026', 'Nov 2020 - March 2024']
	);
});

test('keeps a winter together across the new year', () => {
	assert.equal(seasonOf('2025-12-31'), '2025-winter');
	assert.equal(seasonOf('2026-02-28'), '2025-winter');
	assert.equal(seasonOf('2026-03-01'), '2026-spring');
	assert.equal(seasonOf('2026-11-30'), '2026-autumn');
	const [winter] = groupSeasons([photo('b', '2026-01-02'), photo('a', '2025-12-30')]);
	assert.equal(winter.label, 'Winter 2025–26');
});

test('a new season never changes the names of the ones before it', () => {
	const before = groupSeasons([photo('b', '2025-10-01'), photo('a', '2024-10-01')]);
	const after = groupSeasons([
		photo('c', '2026-10-01'),
		photo('b', '2025-10-01'),
		photo('a', '2024-10-01')
	]);
	assert.deepEqual(
		after.slice(1).map((season) => season.name.text),
		before.map((season) => season.name.text)
	);
	assert.equal(new Set(after.map((season) => season.name.text)).size, 3);
});

test('shortens the season menu once there are many years', () => {
	const photos = [2026, 2025, 2024, 2023].flatMap((year) =>
		['10', '07', '04'].map((month) => photo(`${year}${month}`, `${year}-${month}-01`))
	);
	const menu = seasonMenu(groupSeasons(photos));
	assert.equal(menu.length, 8);
	assert.deepEqual(
		menu.slice(-2).map((item) => item.label),
		['2024', '2023']
	);
});

test('lays out every photo, folds long seasons and leaves none alone on the last row', () => {
	const place = { index: 0, seasons: 4, narrow: false, open: false };
	for (let count = 2; count <= 24; count++) {
		const { rows, hidden } = layRows(many(count, '2026-10-01'), place);
		assert.equal(hidden, 0);
		assert.equal(rows.flatMap((row) => row.photos).length, count);
		if (rows.length > 1) assert.ok(rows.at(-1).photos.length > 1 || rows.at(-2).photos.length > 2);
	}
	assert.equal(layRows(many(60, '2026-10-01'), place).hidden, 36);
	assert.equal(layRows(many(60, '2026-10-01'), { ...place, open: true }).hidden, 0);
	assert.equal(layRows(many(9, '2020-10-01'), { ...place, index: 12, seasons: 20 }).hidden, 6);
});

test('a long season unfolds into small prints, in the same order', () => {
	const photos = many(300, '2026-10-01');
	const place = { index: 0, seasons: 4, narrow: false, open: true };
	const { rows } = layRows(photos, place);
	assert.deepEqual(
		rows.flatMap((row) => row.photos),
		photos
	);
	assert.equal(rows.at(-1).photos.length, 276);
	assert.deepEqual(
		rows.map((row) => row.small ?? false),
		rows.map((_, i) => i === rows.length - 1)
	);
	assert.ok(!layRows(many(26, '2026-10-01'), place).rows.some((row) => row.small));
});

test('previous and next lead to the photographs on either side, and stop at the ends', () => {
	const photos = many(5, '2026-10-01');
	const from = (at, step) => photos.indexOf(beside(photos, photos[at].id, step));
	assert.deepEqual([from(2, 1), from(2, -1)], [3, 1]);
	assert.deepEqual([from(4, 1), from(0, -1)], [-1, -1]);
});

test('sorts photographs into five colours, each from light to dark', () => {
	const seen = {
		'#3588a9': 'blue',
		'#5f7d4a': 'blue',
		'#b03a2e': 'red',
		'#c98fa6': 'red',
		'#a67c4f': 'yellow',
		'#d9d6d0': 'white',
		'#4c4c50': 'black',
		'#07130c': 'black'
	};
	for (const [hex, name] of Object.entries(seen)) assert.equal(colourOf(hex), name, hex);

	const groups = groupColours(Object.keys(seen).map((hex) => photo(hex, '2026-10-01', hex)));
	assert.deepEqual(
		groups.map(({ key }) => key),
		['blue', 'red', 'yellow', 'white', 'black']
	);
	assert.deepEqual(
		groups[1].photos.map(({ id }) => id),
		['#c98fa6', '#b03a2e']
	);
	assert.equal(groups.flatMap(({ photos }) => photos).length, 8);
	assert.equal(groupColours([photo('a', '2026-10-01', '#b03a2e')]).length, 1);
});

test('names the hills by season while there is room, and then by year', () => {
	const months = ['2026-10', '2026-07', '2026-04', '2025-10', '2025-07'];
	const seasons = groupSeasons(months.map((month) => photo(month, `${month}-01`)));
	const labels = (width) =>
		menuBelow(
			seasons,
			seasons.map((_, i) => ((i + 0.5) * width) / seasons.length)
		);
	assert.deepEqual(
		labels(1000).map(({ label }) => label),
		['Autumn 2026', 'Summer 2026', 'Spring 2026', 'Autumn 2025', 'Summer 2025']
	);
	const years = labels(300);
	assert.deepEqual(
		years.map(({ label, key }) => [label, key]),
		[
			['2026', '2026-autumn'],
			['2025', '2025-autumn']
		]
	);
	assert.equal(years[0].x, 90);
});

test('gives a year one hill, with a winter in the year it began', () => {
	const dates = ['2026-12-05', '2026-07-01', '2026-01-09', '2025-12-30', '2025-04-01'];
	const years = groupYears(groupSeasons(dates.map((date) => photo(date, date))));
	assert.deepEqual(
		years.map(({ key, label, photos }) => [key, label, photos.map(({ id }) => id)]),
		[
			['2026-winter', '2026', dates.slice(0, 2)],
			['2025-winter', '2025', dates.slice(2)]
		]
	);
});

test('a title without a drawing always makes the same one, on the line', () => {
	const drawing = figure('Something new');
	assert.deepEqual(drawing, figure('Something new'));
	assert.notDeepEqual(drawing, figure('Something else'));
	for (const doodle of [drawing, ...Object.values(DOODLES)]) {
		assert.deepEqual(doodle.line.slice(0, 2), [0, 0]);
		assert.deepEqual(doodle.line.slice(-2), [100, 0]);
	}
});

test('the brush font has every character of the classical lines', async () => {
	const characters = new Set((await readFile('static/scroll/font/characters.txt', 'utf8')).trim());
	const sayings = [
		NAME,
		...Object.values(WORDS),
		...Object.values(COLOURS),
		QUOTE,
		{ text: QUOTE.by },
		...Object.values(SEASONS)
			.flat()
			.flatMap(({ name, verse }) => [name, verse])
	];
	const missing = sayings
		.flatMap(({ text }) => [...text.replaceAll('\n', '')])
		.filter((c) => !characters.has(c));
	assert.deepEqual(missing, []);
});

test('the reading line waits near the top and reaches the bottom with the page', () => {
	assert.equal(readingLine(800, 0, 4000), 192);
	assert.equal(readingLine(800, 4000, 4000), 800);
	assert.ok(readingLine(800, 3800, 4000) > 192);
	assert.equal(readingLine(800, 0, 0), 192);
});
