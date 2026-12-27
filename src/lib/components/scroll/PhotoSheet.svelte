<script lang="ts">
	import { tick } from 'svelte';
	import { beside, describe, largePhoto } from '$lib/scroll/album';
	import { formatMonth } from '$lib/scroll/dates';
	import { findPhoto, HILLS, type Arrangement } from '$lib/scroll/photos';
	import { atRest } from '$lib/scroll/rest.svelte';
	import PhotoLines from './PhotoLines.svelte';
	import PhotoRange from './PhotoRange.svelte';
	import Sheet from './Sheet.svelte';

	/** `onechoes` adds the way into visual echoes, on the page that has them. */
	let { onechoes }: { onechoes?: (id: string) => void } = $props();
	let sheet: Sheet;
	/** The photograph that is open, and the order in which the others stand around it. */
	let at = $state('');
	let by = $state<Arrangement>('season');
	const photos = $derived(HILLS[by].flatMap((group) => group.photos));
	const photo = $derived(findPhoto(at));
	const next = $derived(beside(photos, at, 1));
	const previous = $derived(beside(photos, at, -1));
	const rested = atRest(() => at);
	let loaded = $state('');
	let touchStart: number | null = null;

	export async function open(id: string, order: Arrangement = 'season') {
		if (!findPhoto(id)) return;
		at = id;
		by = order;
		await tick();
		sheet.open();
	}
	/** The album has two ends: past them there is nothing to turn to. */
	const turn = (to = photo) => (at = to?.id ?? at);
	/** Once a photograph is here, the ones on either side of it are fetched. */
	function arrived() {
		loaded = at;
		for (const photo of [next, previous]) if (photo) new Image().src = largePhoto(photo.id);
	}
</script>

<Sheet
	bind:this={sheet}
	label="Photograph"
	class="photo-sheet"
	light
	onclose={() => (at = '')}
	onkeydown={(event) => {
		if (event.key === 'ArrowRight') turn(next);
		if (event.key === 'ArrowLeft') turn(previous);
	}}
>
	{#if photo}
		{@const { id, ratio, post } = photo}
		<figure
			tabindex="-1"
			data-first
			style:--ratio={ratio}
			class:loaded={loaded === id}
			onpointerdown={(event) => (touchStart = event.pointerType === 'touch' ? event.clientX : null)}
			onpointerup={(event) => {
				const moved = touchStart === null ? 0 : event.clientX - touchStart;
				if (Math.abs(moved) > 60) turn(moved < 0 ? next : previous);
				touchStart = null;
			}}
			onpointercancel={() => (touchStart = null)}
		>
			{#key id}
				<PhotoLines {id} pace={1400} />
				{#if rested.id === id}
					<img src={largePhoto(id)} alt={describe(photo)} onload={arrived} />
				{/if}
			{/key}
		</figure>
		<PhotoRange {by} {at} largest={15} onmove={(id) => (at = id)} />
		<div class="actions">
			<p aria-live="polite">{describe(photo)}. {formatMonth(photo.date)}</p>
			<a class="text-link" href={post}>Original post</a>
			{#if onechoes}
				<button
					type="button"
					class="text-link"
					onclick={async () => {
						const from = id;
						await sheet.close();
						onechoes(from);
					}}>Find visual echoes</button
				>
			{/if}
			<div>
				<button
					type="button"
					class="text-link"
					aria-disabled={!previous}
					onclick={() => turn(previous)}>Previous</button
				>
				<button type="button" class="text-link" aria-disabled={!next} onclick={() => turn(next)}
					>Next</button
				>
				<button type="button" class="text-link" onclick={() => sheet.close()}>Close</button>
			</div>
		</div>
	{/if}
</Sheet>
