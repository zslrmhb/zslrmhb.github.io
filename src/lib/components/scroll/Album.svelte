<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { PERSONAL_INFO } from '$lib/data/personal_info';
	import { albumIntroduction, hillsIntroduction } from '$lib/data/landing';
	import { layRows, seasonMenu } from '$lib/scroll/album';
	import { followHash, header } from '$lib/scroll/header.svelte';
	import { mountMargin } from '$lib/scroll/margin';
	import { findPhoto, HILLS, type Arrangement } from '$lib/scroll/photos';
	import { unfolded } from '$lib/scroll/unfolded.svelte';
	import { WORDS } from '$lib/scroll/words';
	import AlbumPrint from './AlbumPrint.svelte';
	import AlbumRange from './AlbumRange.svelte';
	import Saying from './Saying.svelte';
	import type { Snippet } from 'svelte';

	let {
		onphoto,
		standalone = false,
		children
	}: {
		onphoto: (id: string, by?: Arrangement) => void;
		/** On its own page the album carries the page's title. */
		standalone?: boolean;
		children?: Snippet;
	} = $props();

	const MOON = '17872098144435420';
	const { GitHub, LinkedIn } = PERSONAL_INFO.contact.social;
	const seasons = HILLS.season;
	const menu = seasonMenu(seasons);
	/** The last season ends on the right, where the boat's wake begins. */
	const goesBack = (index: number) => (index % 2 === 0) === (seasons.length % 2 === 0);

	let root: HTMLElement;
	let narrow = $state(false);
	const beginning = $derived(page.route.id === '/' ? '#scroll' : '/');

	async function unfold(key: string, shown: number) {
		unfolded.add(key);
		await tick();
		root
			.querySelectorAll<HTMLElement>(`#season-${key} .print`)
			[shown]?.focus({ preventScroll: true });
	}

	onMount(() => {
		const phone = matchMedia('(max-width: 700px)');
		narrow = phone.matches;
		const change = () => (narrow = phone.matches);
		phone.addEventListener('change', change);
		const lift = mountMargin(root, {
			doodles: seasons.map((season) => season.doodle),
			still: matchMedia('(prefers-reduced-motion: reduce)').matches
		});
		watch();
		return () => {
			phone.removeEventListener('change', change);
			lift();
			header.overAlbum = header.goingDown = false;
		};
	});

	// On the way down the menu steps aside; scrolling back up brings it in again
	let before = 0;
	function watch() {
		const over = root.getBoundingClientRect().top < innerHeight * 0.35;
		if (over !== header.overAlbum) {
			header.overAlbum = over;
			before = scrollY;
		} else if (Math.abs(scrollY - before) > 8) {
			header.goingDown = scrollY > before && scrollY > innerHeight * 0.2;
			before = scrollY;
		}
	}
</script>

<svelte:window onscroll={watch} />

{#snippet marginLine()}
	<svg class="margin-line" aria-hidden="true"><g class="main" /><path class="extra" /></svg>
{/snippet}

<section class="album" id="photographs" aria-label="Photographs" bind:this={root}>
	<div class="album-part intro">
		<svelte:element this={standalone ? 'h1' : 'h2'} class="title">
			<Saying saying={WORDS.photographs} />Photographs
		</svelte:element>
		<p>{albumIntroduction} <span class="of-hills">{hillsIntroduction}</span></p>
		<AlbumRange {onphoto} />
		<noscript>
			<nav aria-label="Seasons">
				{#each menu as { key, label } (key)}
					<a class="text-link" href="#season-{key}">{label}</a>
				{/each}
			</nav>
		</noscript>
		{@render children?.()}
		{@render marginLine()}
	</div>

	{#each seasons as season, index (season.key)}
		{@const { rows, hidden } = layRows(season.photos, {
			index,
			seasons: seasons.length,
			narrow,
			open: unfolded.has(season.key)
		})}
		<section class="album-part season" class:back={goesBack(index)} id="season-{season.key}">
			<svelte:element this={standalone ? 'h2' : 'h3'} class="season-name">
				<Saying saying={season.name} />{season.label}
			</svelte:element>
			<Saying saying={season.verse} class="verse" />
			<div class="rows">
				{#each rows as row, i (i)}
					<div class="photo-row" class:small={row.small}>
						{#each row.photos as photo (photo.id)}
							<AlbumPrint
								{photo}
								height={row.height}
								small={row.small}
								onopen={() => onphoto(photo.id)}
							/>
						{/each}
					</div>
				{/each}
				{#if hidden}
					<button
						type="button"
						class="text-link more"
						onclick={() => unfold(season.key, season.photos.length - hidden)}
						>All {season.photos.length} from {season.label}</button
					>
				{/if}
			</div>
			{@render marginLine()}
		</section>
	{/each}

	<div class="album-part shore">
		<Saying saying={WORDS.home} class="verse" />
		<a class="far-boat" href={beginning} onclick={followHash} aria-label="Back to the beginning">
			<img src="/scroll/boat.webp" alt="The yellow kayak, far away" loading="lazy" />
		</a>
		{#if findPhoto(MOON)}
			<button
				type="button"
				class="moon"
				aria-label="Open the photograph of this moon"
				onclick={() => onphoto(MOON)}><img src="/scroll/moon.webp" alt="" loading="lazy" /></button
			>
		{/if}
		<footer>
			<nav aria-label="Elsewhere">
				<a class="text-link" href={GitHub.url}>GitHub</a>
				<a class="text-link" href={LinkedIn.url}>LinkedIn</a>
				<a class="text-link" href={beginning} onclick={followHash}>Back to the beginning</a>
			</nav>
		</footer>
		{@render marginLine()}
	</div>
</section>
