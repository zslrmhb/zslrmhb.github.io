# Hongbin Miao · personal site

A handscroll drawn with one line: a boat (a point) leaves a wake (a line) that runs past the work, the notes and the photographs, closes into a skylight (a plane), and winds on through an album by season. Built with SvelteKit 5 and Markdown.

## Adding things

Everything on the scroll comes from data, and the line makes room for it.

| To add            | Do this                                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A project         | One entry in `src/lib/data/projects.ts`. `video`, `image` and `pen` are optional; without a `pen` drawing the title makes its own, always the same one. |
| A job or a school | One entry in `src/lib/data/experience.ts` or `education.ts`.                                                                                            |
| A note            | `src/content/<slug>.md`, see below. Its contents list is made from the `##` and `###` headings.                                                         |
| A photograph      | Post it on Instagram. The weekly job fetches it, draws it, and puts it in its season and on the hills.                                                  |

Lists sort themselves, newest first. `PLACES` in `src/lib/scroll/content.ts` sets how many entries each list shows on the scroll; the rest open from “All”. `SCENES` in the same file sets which photograph stands beside which part, by Instagram id.

### Photographs and their drawings

```sh
npm run photos:fetch            # new Instagram photos, then their drawings (the weekly job runs this)
npm run photos:draw             # drawings only, for photos that have none yet
npm run photos:draw -- --all    # every drawing again, after changing src/lib/scroll/trace.js
```

The drawing step needs `cwebp` and `dwebp` (`brew install webp`) and Node 22.18 or newer. It trims the borders some camera apps add, traces the edges and the horizon, picks the one colour that stands for the photograph from far away, and writes `src/data/album.json` and `static/scroll/`. A `colour` changed by hand in `album.json` stays as it is. Two more files are for corrections by hand:

- `src/data/photo-frame.json`: the picture inside its border as `[left, top, right, bottom]`, from 0 to 1, for a photo the program trims wrongly;
- `src/data/photo-alt.json`: a description to use instead of the Instagram caption.

### The hills

The album begins with all of its photographs at once, as hills: one dab of the brush for each, in its own colour. `src/lib/scroll/range.ts` piles them up and makes the dabs smaller as the album grows, so the hills always fit into one screen; it was tried with 2,000. Every season is a hill. When seasons would get too narrow, every year is one instead (`hillsOn` in `photos.ts`). The five colours they can also be sorted by are `COLOURS` in `words.ts`, and `colourOf` in `album.ts` decides which photograph belongs to which.

### Chinese lines

The name, the classical lines, their English and the season names are in `src/lib/scroll/words.ts`. Seasons get their names from the oldest one up, so a new season never renames an old one. The brush font holds only the characters used there. After adding new ones, run `npm run font:brush`; `scripts/build-brush-font.py` says which fonts to download first. A test fails if a character is missing.

### Typefaces

All of them are open fonts, cut down to what the site uses and served from `static/scroll/font`, so that no page waits for another server. Their licences lie beside them.

- Scroll Brush writes the Chinese. It is the brush writing of Aoyagi Kouzan (青柳衡山), from the open font Bakudai, with brackets that lie down where the words run down.
- Scroll Letters writes the English titles, labels and notes in the margin. These are the Latin letters of the same font, upright and separate like Chinese regular script (楷書), with their weight and spacing evened out.
- Spectral is for longer text. The first two are made by `npm run font:brush`; this one was cut from the files at [google/fonts](https://github.com/google/fonts/tree/main/ofl/spectral) with `pyftsubset`, for Latin letters.

### Tab icon and share picture

The browser tab shows `static/scroll/icon.svg` (with two PNG copies for browsers that need them). When someone shares the link, chats and social sites show `static/scroll/share.jpg`, 1200 × 630.

## Where the design lives

- `src/lib/components/scroll`: the handscroll, the album, and the sheets that open over them;
- `src/lib/scroll`: the brush (`pen.ts`), the moving paper (`roll.ts`), the line beside the album (`margin.ts`), the drawing program (`trace.js`), the hills (`range.ts`) and small drawings (`doodles.ts`);
- `src/lib/styles`: one stylesheet for each part. Colours and typefaces are at the top of `base.css`.

`DESIGN.md` describes the choices behind it.

## Notes

- Add a note as `src/content/<slug>.md` with frontmatter and Markdown body.
- Set `published: true` when it is ready for the public notes index.
- Use a fenced `interactive` block only when the note needs a registered visual experiment.
- `src/content/interaction-lab.md` is the public regression surface for the interaction system; update it whenever a widget contract changes.

## Interaction architecture

The 2D test renderer uses Canvas with D3 scales in `src/lib/interactive/plot.ts`. The 3D test renderer uses Threlte (`@threlte/core` and `@threlte/extras`) over Three.js. Both share the renderer-agnostic numerical model in `physics.ts`. The 3D explorer is dynamically imported only after a reader selects “Explore in 3D”, keeping the initial note bundle light.

Reusable UI controls live in [`src/lib/components/interactive`](src/lib/components/interactive):

- `WidgetFrame` — title, subtitle, content, and caption shell;
- `RangeControl` — labelled numeric range input;
- `ToggleControl` — labelled boolean input;
- `SegmentedControl` — accessible mutually exclusive choices.

Markdown authors do not import these components directly. `scripts/remark-interactive.js` validates a small YAML declaration and maps it to a registered Svelte widget.

## Checks

```sh
npm run check
npm test
npm run lint
npm run build
```

`docs/` is the generated GitHub Pages artifact. `design-demos/` contains historical design review material and is ignored by Git.
