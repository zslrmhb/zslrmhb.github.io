<script lang="ts">
	import type { Entry } from '$lib/scroll/content';
	import EntryList from './EntryList.svelte';
	import PenRule from './PenRule.svelte';

	/** A whole list by year, each year on its own line. `level` is the heading level of the years. */
	let {
		entries,
		level = 2,
		onentry
	}: { entries: Entry[]; level?: 2 | 3; onentry?: (entry: Entry) => void } = $props();

	const id = $props.id();
	let wanted = $state('');
	const matches = $derived.by(() => {
		const query = wanted.trim().toLowerCase();
		return entries.filter((entry) =>
			[entry.title, ...entry.lines, entry.year].join(' ').toLowerCase().includes(query)
		);
	});
	const years = $derived([...new Set(matches.map((entry) => entry.year))]);
</script>

{#if entries.length > 12}
	<input
		type="search"
		placeholder="Find"
		aria-label="Find in this list"
		id="{id}-find"
		bind:value={wanted}
	/>
{/if}
{#each years as year, i (year)}
	<section class="year">
		<svelte:element this={`h${level}`}>{year}</svelte:element>
		<PenRule turn={i} />
		<EntryList entries={matches.filter((entry) => entry.year === year)} {onentry} />
	</section>
{:else}
	<p class="nothing">Nothing here by that name.</p>
{/each}
