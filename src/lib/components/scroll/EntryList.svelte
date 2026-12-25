<script lang="ts">
	import type { Entry } from '$lib/scroll/content';

	let {
		entries,
		more = '',
		total = 0,
		moreHref,
		onentry,
		onmore
	}: {
		entries: Entry[];
		/** The years that the last place on the scroll covers; empty when everything is shown. */
		more?: string;
		total?: number;
		moreHref?: string;
		onentry?: (entry: Entry) => void;
		onmore?: () => void;
	} = $props();
</script>

{#snippet lines(entry: Entry)}
	{#each entry.lines as line, i (i)}<span>{line}</span>{/each}
{/snippet}

<ul class="row">
	{#each entries as entry, i (i)}
		<li>
			{#if entry.href}
				<a href={entry.href}><b>{entry.title}</b>{@render lines(entry)}</a>
			{:else}
				<button type="button" onclick={() => onentry?.(entry)}
					><b>{entry.title}</b>{@render lines(entry)}</button
				>
			{/if}
		</li>
	{/each}
	{#if more}
		<li class="all">
			{#if moreHref}
				<a href={moreHref}><b>All {total}</b><span>{more}</span></a>
			{:else}
				<button type="button" onclick={onmore}><b>All {total}</b><span>{more}</span></button>
			{/if}
		</li>
	{/if}
</ul>
