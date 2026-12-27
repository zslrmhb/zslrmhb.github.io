<script lang="ts">
	import { tick } from 'svelte';
	import { describe, largePhoto, type AlbumPhoto } from '$lib/scroll/album';
	import { formatMonth } from '$lib/scroll/dates';
	import { findPhoto, PHOTOS } from '$lib/scroll/photos';
	import PhotoLines from './PhotoLines.svelte';
	import Sheet from './Sheet.svelte';

	/** `onechoes` adds the way into visual echoes, on the page that has them. */
	let { onechoes }: { onechoes?: (id: string) => void } = $props();
	let sheet: Sheet;
	let photo = $state<AlbumPhoto>();
	let loaded = $state('');
	let touchStart: number | null = null;

	export async function open(id: string) {
		const found = findPhoto(id);
		if (!found) return;
		photo = found;
		await tick();
		sheet.open();
	}
	const beside = (current: AlbumPhoto, by: number) =>
		PHOTOS[(PHOTOS.indexOf(current) + by + PHOTOS.length) % PHOTOS.length];
	function turn(by: number) {
		if (photo) photo = beside(photo, by);
	}
	/** Once a photograph is here, the ones on either side of it are fetched. */
	function arrived(current: AlbumPhoto) {
		loaded = current.id;
		for (const by of [1, -1]) new Image().src = largePhoto(beside(current, by).id);
	}
</script>

<Sheet
	bind:this={sheet}
	label="Photograph"
	class="photo-sheet"
	light
	onclose={() => (photo = undefined)}
	onkeydown={(event) => {
		if (event.key === 'ArrowRight') turn(1);
		if (event.key === 'ArrowLeft') turn(-1);
	}}
>
	{#if photo}
		{@const current = photo}
		{@const { id, ratio, post } = photo}
		<figure
			tabindex="-1"
			data-first
			style:--ratio={ratio}
			class:loaded={loaded === id}
			onpointerdown={(event) => (touchStart = event.pointerType === 'touch' ? event.clientX : null)}
			onpointerup={(event) => {
				const moved = touchStart === null ? 0 : event.clientX - touchStart;
				if (Math.abs(moved) > 60) turn(moved < 0 ? 1 : -1);
				touchStart = null;
			}}
			onpointercancel={() => (touchStart = null)}
		>
			{#key id}
				<PhotoLines {id} />
				<img src={largePhoto(id)} alt={describe(photo)} onload={() => arrived(current)} />
			{/key}
		</figure>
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
			<button type="button" class="text-link" onclick={() => turn(-1)}>Previous</button>
			<button type="button" class="text-link" onclick={() => turn(1)}>Next</button>
			<button type="button" class="text-link" onclick={() => sheet.close()}>Close</button>
		</div>
	{/if}
</Sheet>
