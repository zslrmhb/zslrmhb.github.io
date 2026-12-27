// Prepares every photograph for the album: a picture without the border some camera apps add,
// a pen drawing of it, and the one colour that stands for it from far away. Runs after the weekly
// Instagram refresh and only handles photos it has not seen before, so it is quick. Needs cwebp and
// dwebp.
//
//   npm run photos:draw             new photos only
//   npm run photos:draw -- --all    every photo again, after a change to the drawing program
import { execFile as execFileCallback } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rename, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { seasonOf } from '../src/lib/scroll/dates.ts';
import { draw, findPicture } from '../src/lib/scroll/trace.js';
import { imageDimensions } from './photo-assets.mjs';
import { mainColour } from './photo-colour.mjs';

const execFile = promisify(execFileCallback);
const LARGE = 1700;
const SMALL = 900;
/** Below this difference in proportion the picture was not trimmed, and the site can use its normal sizes. */
const SAME = 0.004;

const readJson = async (file, fallback) =>
	existsSync(file) ? JSON.parse(await readFile(file, 'utf8')) : fallback;

async function writeSafely(file, text) {
	await writeFile(`${file}.tmp`, text);
	await rename(`${file}.tmp`, file);
}

/** Brightness values of a WebP file, one per pixel. */
async function readGray(file, scratch) {
	const output = path.join(scratch, `${path.basename(file)}.pgm`);
	await execFile('dwebp', ['-quiet', file, '-pgm', '-o', output]);
	const bytes = await readFile(output);
	await unlink(output);
	// dwebp writes the brightness first, in rows of an even length, and the colours below it
	const { width, height } = imageDimensions(await readFile(file));
	const header = /^P5\s+(\d+)\s+\d+\s+255\s/.exec(bytes.subarray(0, 40).toString('latin1'));
	if (!header) throw new Error(`Could not read ${file}`);
	const stride = Number(header[1]);
	const gray = new Uint8Array(width * height);
	for (let y = 0; y < height; y++) {
		const row = header[0].length + y * stride;
		gray.set(bytes.subarray(row, row + width), y * width);
	}
	return { gray, width, height };
}

/** Red, green and blue of a WebP file, made small first: from far away nobody sees more. */
async function readColours(file, scratch) {
	const output = path.join(scratch, `${path.basename(file)}.ppm`);
	await execFile('dwebp', ['-quiet', file, '-scale', '64', '64', '-ppm', '-o', output]);
	const bytes = await readFile(output);
	await unlink(output);
	return bytes.subarray(bytes.length - 64 * 64 * 3);
}

/** Cut `box` out of the original and save it no larger than `longest`. */
async function savePicture(source, destination, box, longest) {
	const { x, y, width, height } = box;
	const size = [];
	if (Math.max(width, height) > longest)
		size.push('-resize', ...(width > height ? [longest, 0] : [0, longest]));
	const temporary = `${destination}.tmp.webp`;
	await execFile(
		'cwebp',
		['-quiet', '-q', '80', '-m', '4', '-metadata', 'icc']
			.concat(['-crop', x, y, width, height], size, [source, '-o', temporary])
			.map(String)
	);
	await rename(temporary, destination);
}

/**
 * @param {{ root?: string, all?: boolean }} options `root` is the folder of the site
 * @returns {Promise<{ total: number, drawn: string[], failed: string[] }>}
 */
export async function drawPhotos({ root = '.', all = false } = {}) {
	const data = path.join(root, 'src/data');
	const pictures = path.join(root, 'static/scroll/photos');
	const pens = path.join(root, 'static/scroll/pen');
	await mkdir(pictures, { recursive: true });
	await mkdir(pens, { recursive: true });
	const scratch = await mkdtemp(path.join(tmpdir(), 'draw-photos-'));

	const photos = await readJson(path.join(data, 'photos.json'), []);
	const alts = await readJson(path.join(data, 'photo-alt.json'), {});
	const frames = await readJson(path.join(data, 'photo-frame.json'), {});
	const known = new Map(
		(await readJson(path.join(data, 'album.json'), [])).map((entry) => [entry.id, entry])
	);
	const drawings = new Map();
	for (const file of await readdir(pens))
		if (file.endsWith('.json'))
			for (const [id, pen] of Object.entries(await readJson(path.join(pens, file), {})))
				drawings.set(id, pen);

	const drawn = [];
	const failed = [];

	async function prepare(photo) {
		const large = path.join(pictures, `${photo.id}.webp`);
		const small = path.join(pictures, `${photo.id}-${SMALL}.webp`);
		let entry = known.get(photo.id);
		const ready =
			entry && drawings.has(photo.id) && existsSync(large) && (!entry.trimmed || existsSync(small));
		if (!ready || all) {
			const source = path.join(root, 'static', photo.url);
			const medium = await readGray(path.join(root, 'static', photo.medium), scratch);
			const [left, top, right, bottom] = frames[photo.id] ??
				findPicture(medium.gray, medium.width, medium.height) ?? [0, 0, 1, 1];
			const box = {
				x: Math.round(left * photo.width),
				y: Math.round(top * photo.height),
				width: Math.round((right - left) * photo.width),
				height: Math.round((bottom - top) * photo.height)
			};
			const ratio = Number((box.width / box.height).toFixed(4));
			const trimmed = Math.abs(ratio - photo.width / photo.height) > SAME;
			await savePicture(source, large, box, LARGE);
			if (trimmed) await savePicture(source, small, box, SMALL);
			const picture = trimmed ? await readGray(small, scratch) : medium;
			drawings.set(photo.id, draw(picture.gray, picture.width, picture.height));
			entry = { ratio, trimmed };
			drawn.push(photo.id);
		}
		const seen = entry.trimmed ? small : path.join(root, 'static', photo.medium);
		return {
			id: photo.id,
			alt: (alts[photo.id] || photo.alt || '').replace(/\.$/, ''),
			date: photo.takenAt.slice(0, 10),
			ratio: entry.ratio,
			trimmed: entry.trimmed,
			colour: entry.colour ?? mainColour(await readColours(seen, scratch)),
			post: photo.permalink
		};
	}

	const newestFirst = [...photos].sort((a, b) => (a.takenAt < b.takenAt ? 1 : -1));
	const entries = new Map();
	const queue = [...newestFirst];
	const work = async () => {
		for (let photo = queue.shift(); photo; photo = queue.shift())
			try {
				entries.set(photo.id, await prepare(photo));
			} catch (error) {
				// One unreadable photo must not stop the refresh; it is tried again next time
				failed.push(photo.id);
				console.warn(`::warning::Could not draw photo ${photo.id}: ${error.message}`);
			}
	};
	await Promise.all([work(), work(), work(), work()]);
	await rm(scratch, { recursive: true });

	const album = newestFirst.map((photo) => entries.get(photo.id)).filter(Boolean);
	if (photos.length && !album.length) throw new Error('No photo could be prepared');

	const seasons = new Map();
	for (const { id, date } of album) {
		const season = seasonOf(date);
		seasons.set(season, { ...seasons.get(season), [id]: drawings.get(id) });
	}
	for (const [season, pen] of seasons)
		await writeSafely(path.join(pens, `${season}.json`), JSON.stringify(pen));
	await writeSafely(path.join(data, 'album.json'), `${JSON.stringify(album, null, '\t')}\n`);

	// Pictures of photos that left the archive. A photo that merely failed keeps its files
	const ids = new Set(photos.map((photo) => photo.id));
	for (const file of await readdir(pictures)) {
		const id = /^(\d+)(-\d+)?\.webp$/.exec(file)?.[1];
		if (id && !ids.has(id)) await unlink(path.join(pictures, file));
	}
	for (const file of await readdir(pens))
		if (file.endsWith('.json') && !seasons.has(file.slice(0, -5)))
			await unlink(path.join(pens, file));

	return { total: album.length, drawn, failed };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
	const { total, drawn, failed } = await drawPhotos({ all: process.argv.includes('--all') });
	console.log(
		`${total} photos in the album, ${drawn.length} newly drawn, ${failed.length} skipped.`
	);
}
