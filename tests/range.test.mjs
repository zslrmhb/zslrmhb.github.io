import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { mainColour } from '../scripts/photo-colour.mjs';
import { groupColours, groupSeasons, groupYears } from '../src/lib/scroll/album.ts';
import { nearest, pile } from '../src/lib/scroll/range.ts';

const album = JSON.parse(await readFile('src/data/album.json', 'utf8'));
const sizes = (groups) => groups.map((group) => group.photos.length);
/** Seasons as uneven as real ones: some with a handful of photographs, some with many. */
const uneven = (seasons, mean) =>
	Array.from({ length: seasons }, (_, i) => Math.max(1, Math.round(mean * (0.2 + 0.4 * (i % 5)))));

const ALBUMS = {
	'by season': sizes(groupSeasons(album)),
	'by year': sizes(groupYears(groupSeasons(album))),
	'by colour': sizes(groupColours(album)),
	'one photograph': [1],
	'500 photographs': uneven(20, 25),
	'2,000 photographs': uneven(44, 45),
	'2,000 photographs in five hills': [610, 260, 580, 110, 440]
};
const PAGES = {
	computer: { width: 1180, height: 150, largest: 24 },
	phone: { width: 305, height: 145, largest: 15 },
	'below a photograph': { width: 1180, height: 60, largest: 15 }
};

for (const [name, counts] of Object.entries(ALBUMS))
	for (const [place, page] of Object.entries(PAGES))
		test(`piles up an album ${name}, ${place}`, () => {
			const { dabs, middles, size, top } = pile(counts, page);
			assert.equal(
				dabs.length,
				counts.reduce((sum, count) => sum + count, 0)
			);
			assert.ok(size <= page.largest && size > 1.5, `dabs of ${size}`);
			assert.ok(top + size * 0.25 <= page.height, `${top} high`);
			for (const { x, y } of dabs) {
				assert.ok(y > 0);
				assert.ok(x > -size && x < page.width + size, `a dab at ${x}`);
			}

			// One hill after another, each from left to right, and no dab hidden behind another
			let from = 0;
			counts.forEach((count, hill) => {
				const own = dabs.slice(from, (from += count)).map(({ x }) => x);
				assert.deepEqual(
					own,
					own.toSorted((a, b) => a - b)
				);
				if (hill) assert.ok(middles[hill] > middles[hill - 1]);
				// A hill may lean on its neighbours, but does not come out behind them
				assert.ok(own[0] > (middles[hill - 1] ?? 0) - size * 2);
				assert.ok(own.at(-1) < (middles[hill + 1] ?? page.width) + size * 2);
			});
			dabs.forEach(({ x, y }, i) => assert.equal(nearest(dabs, x, y), i));
			assert.deepEqual(pile(counts, page).dabs, dabs);
		});

test('the boat finds the dab beside it before one above it', () => {
	const dabs = [
		{ x: 0, y: 0 },
		{ x: 10, y: 0 },
		{ x: 20, y: 30 }
	];
	assert.equal(nearest(dabs, 4), 0);
	assert.equal(nearest(dabs, 17), 2);
	assert.equal(nearest(dabs, 17, 0), 1);
	assert.equal(nearest(dabs, 17, 28), 2);
});

test('one colour stands for a photograph: something vivid before a lot of grey', () => {
	const rgb = (...parts) =>
		Uint8Array.from(parts.flatMap(([count, colour]) => Array(count).fill(colour).flat()));
	const grey = [128, 128, 130];
	assert.equal(mainColour(rgb([100, grey])), '#808082');
	assert.equal(mainColour(rgb([85, grey], [15, [200, 40, 30]])), '#c8281e');
	// A speck is not what the photograph is about
	assert.equal(mainColour(rgb([999, grey], [9, [200, 40, 30]])), '#808082');
	for (const { id, colour } of album) assert.match(colour, /^#[0-9a-f]{6}$/, id);
});
