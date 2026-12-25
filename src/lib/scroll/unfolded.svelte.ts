import { SvelteSet } from 'svelte/reactivity';

/** Seasons the reader has unfolded, kept while they move between pages so that coming back finds the same page. */
export const unfolded = new SvelteSet<string>();
