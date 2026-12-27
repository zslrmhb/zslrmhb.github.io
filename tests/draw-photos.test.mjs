import assert from 'node:assert/strict';
import { execFile as execFileCallback } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import { drawPhotos } from '../scripts/draw-photos.mjs';
import { draw, findPicture } from '../src/lib/scroll/trace.js';

const execFile = promisify(execFileCallback);

/** A picture of a dark shore under a light sky, with an optional white border. */
function shore(width, height, border = 0) {
	const gray = new Uint8Array(width * height).fill(255);
	for (let y = border; y < height - border; y++)
		for (let x = border; x < width - border; x++)
			gray[y * width + x] = y < height * 0.6 ? 170 + (x % 7) : 40 + ((x * y) % 5);
	return gray;
}

test('finds the horizon and carries it on past both edges', () => {
	const drawing = draw(shore(600, 400), 600, 400);
	assert.equal(drawing.h, 667);
	assert.ok(Math.abs(drawing.z - 0.6) < 0.02);
	assert.ok(drawing.l.length > 0);
	assert.ok(drawing.e.some((line) => line[0] === 0 && line[4] < 0));
	assert.ok(drawing.e.some((line) => line[0] === 1000 && line[4] > 1000));
	assert.deepEqual(drawing, draw(shore(600, 400), 600, 400));
});

test('trims a flat border and leaves other pictures whole', () => {
	const [left, top, right, bottom] = findPicture(shore(600, 400, 30), 600, 400);
	assert.ok(Math.abs(left - 0.053) < 0.01 && Math.abs(right - 0.947) < 0.01);
	assert.ok(Math.abs(top - 0.08) < 0.01 && Math.abs(bottom - 0.92) < 0.01);
	assert.equal(findPicture(shore(600, 400), 600, 400), null);
});

test('draws new photos, keeps old ones and cleans up after removed ones', async (t) => {
	const root = await mkdtemp(path.join(tmpdir(), 'album-'));
	t.after(() => rm(root, { recursive: true }));
	await mkdir(path.join(root, 'src/data'), { recursive: true });
	await mkdir(path.join(root, 'static/ig'), { recursive: true });
	const add = async (id, takenAt, border) => {
		const pgm = path.join(root, `${id}.pgm`);
		await writeFile(
			pgm,
			Buffer.concat([Buffer.from('P5\n960 640\n255\n'), shore(960, 640, border)])
		);
		for (const name of [`${id}.webp`, `${id}-960.webp`])
			await execFile('cwebp', [
				'-quiet',
				'-q',
				'90',
				pgm,
				'-o',
				path.join(root, 'static/ig', name)
			]);
		return {
			id,
			takenAt,
			url: `/ig/${id}.webp`,
			medium: `/ig/${id}-960.webp`,
			width: 960,
			height: 640,
			permalink: `https://example.com/${id}`,
			alt: 'A shore.'
		};
	};
	const save = (photos) =>
		writeFile(path.join(root, 'src/data/photos.json'), JSON.stringify(photos));
	const album = async () =>
		JSON.parse(await readFile(path.join(root, 'src/data/album.json'), 'utf8'));
	const pictures = async () => (await readdir(path.join(root, 'static/scroll/photos'))).sort();

	const first = await add('1', '2025-10-01T00:00:00+0000', 0);
	const second = await add('2', '2026-01-05T00:00:00+0000', 40);
	await save([first]);
	assert.deepEqual((await drawPhotos({ root })).drawn, ['1']);
	await save([first, second]);
	assert.deepEqual((await drawPhotos({ root })).drawn, ['2']);
	assert.deepEqual((await drawPhotos({ root })).drawn, []);
	assert.deepEqual(
		(await album()).map(({ id, trimmed, alt }) => [id, trimmed, alt]),
		[
			['2', true, 'A shore'],
			['1', false, 'A shore']
		]
	);
	for (const { colour } of await album()) assert.match(colour, /^#[0-9a-f]{6}$/);
	assert.deepEqual(await pictures(), ['1.webp', '2-900.webp', '2.webp']);
	assert.deepEqual((await readdir(path.join(root, 'static/scroll/pen'))).sort(), [
		'2025-autumn.json',
		'2025-winter.json'
	]);

	// A photo that cannot be read is skipped without losing the others
	await save([second, { ...first, id: '3', url: '/ig/missing.webp', medium: '/ig/missing.webp' }]);
	assert.deepEqual((await drawPhotos({ root })).failed, ['3']);
	assert.deepEqual(
		(await album()).map(({ id }) => id),
		['2']
	);
	assert.deepEqual(await pictures(), ['2-900.webp', '2.webp']);
});
