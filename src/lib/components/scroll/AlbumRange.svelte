<script lang="ts">
	import { menuBelow, smallPhoto, type PhotoGroup } from '$lib/scroll/album';
	import { followHash } from '$lib/scroll/header.svelte';
	import { clamp, mix } from '$lib/scroll/math';
	import { hand, outline } from '$lib/scroll/pen';
	import { PHOTOS, type Arrangement } from '$lib/scroll/photos';
	import type { Range } from '$lib/scroll/range';
	import { atRest } from '$lib/scroll/rest.svelte';
	import { COLOURS, WORDS, type ColourName } from '$lib/scroll/words';
	import PhotoLines from './PhotoLines.svelte';
	import Saying from './Saying.svelte';
	import PhotoRange, { type Here } from './PhotoRange.svelte';

	/** The hills at the start of the album. The photograph the boat is at rises from its dab. */
	let { onphoto }: { onphoto: (id: string, by: Arrangement) => void } = $props();

	let by = $state<Arrangement>('season');
	let at = $state(PHOTOS[0].id);
	let sky = $state(0);

	const rested = atRest(() => at);
	let loaded = $state('');

	/** The gap between the sky and the highest hill, as in range.css. */
	const GAP = 16;
	/** The verse at the end of the sky, with the space around it. */
	const VERSE = 72;
	/** The photograph fills the sky over its dab. One that reaches the verse covers all of it. */
	function stand({ photo, x, y, width, height }: Here) {
		const wide = Math.min(sky * photo.ratio, width);
		const end = width - wide;
		const left = x + wide / 2 > width - VERSE ? end : Math.max(0, x - wide / 2);
		const hook = clamp(x, left + 12, left + wide - 12);
		const foot = height + GAP;
		const string = [x, -y - 5, mix(x, hook, 0.3) + 3, -(y + foot) / 2, hook, -foot - 1];
		return { left, wide, foot, d: outline(hand(string, { width: 0.85, jitter: 0.6, step: 4 })) };
	}
</script>

<!-- The hills need more height for more photographs, but never more than a part of the window -->
<div class="hills-of-photographs" style:--need="{40 + 4 * Math.sqrt(PHOTOS.length)}px">
	<div class="sky" bind:clientHeight={sky}><Saying saying={WORDS.hills} class="verse" /></div>
	<PhotoRange
		{by}
		{at}
		largest={24}
		loose
		onmove={(id) => (at = id)}
		onpick={() => onphoto(at, by)}
	>
		{#snippet above(here: Here)}
			{@const { photo } = here}
			{@const { left, wide, foot, d } = stand(here)}
			<svg aria-hidden="true"><path {d} /></svg>
			<button
				type="button"
				class="risen"
				class:loaded={loaded === photo.id}
				tabindex="-1"
				aria-hidden="true"
				style:left="{left}px"
				style:width="{wide}px"
				style:bottom="{foot}px"
				style:aspect-ratio={photo.ratio}
				onclick={() => onphoto(photo.id, by)}
			>
				{#key photo.id}
					<PhotoLines id={photo.id} pace={650} />
					{#if rested.id === photo.id}
						<img src={smallPhoto(photo)} alt="" onload={() => (loaded = photo.id)} />
					{/if}
				{/key}
			</button>
		{/snippet}
		{#snippet below(hills: PhotoGroup[], { middles }: Range)}
			{#if by === 'season'}
				<nav aria-label="Seasons">
					{#each menuBelow(hills, middles) as { key, label, x } (key)}
						<a class="text-link" href="#season-{key}" style:left="{x}px" onclick={followHash}
							>{label}</a
						>
					{/each}
				</nav>
			{:else}
				<ul>
					{#each hills as { key, label }, i (key)}
						<li style:left="{middles[i]}px">
							<span lang="zh-Hant">{COLOURS[key as ColourName].text}</span>{label}
						</li>
					{/each}
				</ul>
			{/if}
		{/snippet}
	</PhotoRange>
</div>

<div class="arrange" role="group" aria-label="Pile up the photographs">
	{#each [['season', 'By season'], ['colour', 'By colour']] as [key, label] (key)}
		<button
			type="button"
			class="text-link"
			aria-pressed={by === key}
			onclick={() => (by = key as Arrangement)}>{label}</button
		>
	{/each}
</div>
