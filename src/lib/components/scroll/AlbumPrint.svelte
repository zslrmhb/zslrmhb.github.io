<script lang="ts">
	import { onMount } from 'svelte';
	import { describe, smallPhoto, type AlbumPhoto } from '$lib/scroll/album';
	import PhotoLines from './PhotoLines.svelte';

	let { photo, height, onopen }: { photo: AlbumPhoto; height: string; onopen: () => void } =
		$props();
	let element: HTMLElement;
	let seen = $state(false);
	let loaded = $state(false);
	let revealed = $state(false);

	// The brush starts when the photograph comes into view, and the photograph follows
	onMount(() => {
		const observer = new IntersectionObserver(
			([entry]) => {
				if (!entry.isIntersecting) return;
				seen = true;
				observer.disconnect();
			},
			{ rootMargin: '0px 0px -14% 0px' }
		);
		observer.observe(element);
		return () => observer.disconnect();
	});
</script>

<button
	type="button"
	class="print"
	class:seen
	style:--ratio={photo.ratio}
	style:--height={height}
	aria-label="Open photo: {describe(photo)}"
	onclick={onopen}
	bind:this={element}
>
	{#if seen}<PhotoLines id={photo.id} beyond covered={loaded && revealed} />{/if}
	<img
		src={smallPhoto(photo)}
		alt={describe(photo)}
		loading="lazy"
		onload={() => (loaded = true)}
		ontransitionend={() => (revealed = true)}
	/>
</button>
