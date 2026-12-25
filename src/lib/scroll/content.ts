import { EDUCATION } from '../data/education';
import { EXPERIENCE } from '../data/experience';
import { PROJECTS } from '../data/projects';
import type { Post } from '../types';
import { endOf, formatSpan, yearOf } from './dates';

/** One thing hanging under the line: a project, a job, a school or a note. */
export type Entry = {
	title: string;
	/** Shown below the title, in this order. */
	lines: string[];
	year: string;
	/** Where the title leads. Entries without a link open a sheet. */
	href?: string;
};

export type Project = Entry & {
	text: string;
	tools: string;
	dates: string;
	code: string;
	/** Optional. Without either, the sheet shows only the drawing. */
	video?: string;
	image?: string;
	/** A drawing from doodles.ts. Without one, the title makes its own. */
	pen?: string;
};

/**
 * How many places each list has on the scroll. When a list grows past its number, the newest stay
 * there and the last place opens all of them.
 */
export const PLACES = { work: 6, life: 6, school: 3, notes: 5 };
export type ListName = keyof typeof PLACES;

/**
 * The photograph beside each part of the scroll, by its Instagram id. Any photograph works: its
 * drawing and its horizon are found by the program.
 */
export const SCENES = {
	about: '17879754102605413',
	work: '17866066497422193',
	life: '18099506584515798',
	film: '18281700919263067',
	notes: '18355986793152432',
	school: '17882217096567796'
};

const newestFirst = <T>(items: T[], span: (item: T) => string) =>
	[...items].sort((a, b) => {
		const [x, y] = [endOf(span(a)), endOf(span(b))];
		return x === y ? 0 : y > x ? 1 : -1;
	});

export const work: Project[] = newestFirst(PROJECTS.projects, (project) => project.dates).map(
	(project) => {
		const dates = formatSpan(project.dates);
		return {
			title: project.title.trim(),
			lines: [project.description, dates],
			year: yearOf(project.dates),
			text: project.description,
			tools: project.technologies.join(' · '),
			dates,
			code: project.href,
			video: project.video,
			image: project.image,
			pen: project.pen
		};
	}
);

export const life: Entry[] = newestFirst(EXPERIENCE.experience, (job) => job.end).map((job) => ({
	title: job.company.trim(),
	lines: [job.title.trim(), job.location, formatSpan(`${job.start} - ${job.end}`)],
	year: yearOf(`${job.start} - ${job.end}`),
	href: job.href
}));

export const school: Entry[] = newestFirst(EDUCATION.education, (place) => place.end).map(
	(place) => ({
		title: place.school.trim(),
		lines: [place.degree, formatSpan(`${place.start} - ${place.end}`)],
		year: yearOf(place.end),
		href: place.href
	})
);

const formatDay = (date: string) =>
	new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(date));

export const notesFrom = (posts: Post[]): Entry[] =>
	posts.map((post) => ({
		title: post.title,
		lines: [post.summary ?? post.description ?? '', formatDay(post.date)].filter(Boolean),
		year: post.date.slice(0, 4),
		href: `/blog/${post.slug}`
	}));

export type Shelf = { name: ListName; entries: Entry[]; more: string };

/** What fits on the scroll, and the words for the last place when something had to stay off it. */
export function shelve(name: ListName, entries: Entry[]): Shelf {
	const places = PLACES[name];
	if (entries.length <= places) return { name, entries, more: '' };
	const years = entries
		.map((entry) => entry.year)
		.filter(Boolean)
		.sort();
	const [first, last] = [years[0], years.at(-1)];
	return {
		name,
		entries: entries.slice(0, places - 1),
		more: first === last ? `${first}` : `${first} to ${last}`
	};
}
