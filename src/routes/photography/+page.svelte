<script lang="ts">
	import { onMount, tick } from 'svelte';
	import Album from '$lib/components/scroll/Album.svelte';
	import PhotoSheet from '$lib/components/scroll/PhotoSheet.svelte';
	import type { Photo } from '$lib/types';

	/** The photograph that visual echoes starts from until the reader picks one. */
	const FIRST_ECHO = '17922110778324528';

	let photoSheet: PhotoSheet;
	let echoesOpen = $state(false);
	let echoFrom = $state(FIRST_ECHO);

	// Visual echoes needs the whole archive and its own code, so both wait until it is opened
	const echoes = $derived(
		echoesOpen
			? Promise.all([
					import('$lib/components/photography/ColourEchoes.svelte'),
					fetch('/photos.json').then((response): Promise<Photo[]> => response.json())
				]).then(([{ default: ColourEchoes }, photos]) => ({ ColourEchoes, photos }))
			: null
	);

	async function showEchoes(id = echoFrom) {
		echoFrom = id;
		echoesOpen = true;
		await tick();
		await echoes;
		await tick();
		document.getElementById('colour-echoes')?.scrollIntoView();
		document.getElementById('echo-title')?.focus({ preventScroll: true });
	}

	onMount(() => {
		if (location.hash === '#colour-echoes') void showEchoes();
	});
</script>

<svelte:head>
	<title>Photography — Hongbin Miao</title>
	<meta name="description" content="A quiet archive of photographs by Hongbin Miao." />
</svelte:head>

<main id="main" class="photography-page">
	<Album standalone onphoto={(id, by) => photoSheet.open(id, by)}>
		<details class="echoes" bind:open={echoesOpen}>
			<summary class="text-link">Find visual echoes</summary>
			{#if echoes}
				{#await echoes}
					<p>Looking through the album…</p>
				{:then { ColourEchoes, photos }}
					<ColourEchoes
						{photos}
						photo={photos.find((photo) => photo.id === echoFrom) ?? photos[0]}
					/>
				{:catch}
					<p>The archive could not load. Close this and open it again.</p>
				{/await}
			{/if}
		</details>
	</Album>
</main>
<PhotoSheet bind:this={photoSheet} onechoes={(id) => showEchoes(id)} />
