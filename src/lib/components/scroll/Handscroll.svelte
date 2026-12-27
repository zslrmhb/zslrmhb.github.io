<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { homeIntroduction } from '$lib/data/landing';
	import { describe, largePhoto } from '$lib/scroll/album';
	import {
		life,
		SCENES,
		school,
		shelve,
		work,
		type Entry,
		type ListName
	} from '$lib/scroll/content';
	import { header, registerRoll } from '$lib/scroll/header.svelte';
	import { findPhoto } from '$lib/scroll/photos';
	import { mountRoll, type Roll } from '$lib/scroll/roll';
	import { NAME, QUOTE, WORDS } from '$lib/scroll/words';
	import EntryList from './EntryList.svelte';
	import Saying from './Saying.svelte';

	let {
		notes,
		onphoto,
		onproject,
		onlist
	}: {
		notes: Entry[];
		onphoto: (id: string) => void;
		onproject: (project: Entry) => void;
		onlist: (name: ListName) => void;
	} = $props();

	/** The photograph behind the skylight. */
	const BEYOND = '17978731673975286';
	const PORTRAIT_RATIO = 864 / 956;

	const shelves = $derived({
		work: { ...shelve('work', work), total: work.length },
		life: { ...shelve('life', life), total: life.length },
		notes: { ...shelve('notes', notes), total: notes.length },
		school: { ...shelve('school', school), total: school.length }
	});

	let root: HTMLElement;
	let roll: Roll | undefined;
	let pressed = $state(false);

	onMount(() => {
		roll = mountRoll(root, {
			projects: shelves.work.entries,
			beyond: BEYOND,
			still: matchMedia('(prefers-reduced-motion: reduce)').matches,
			onpress: () => (pressed = true),
			onplace: (id) => (header.at = id),
			onthrough: (through) => (header.through = through)
		});
		registerRoll(roll);
		return () => {
			registerRoll(null);
			roll?.destroy();
		};
	});

	// Arriving by a link such as /#work, or coming back to where the reader was
	afterNavigate(({ to, type }) => {
		const id = decodeURIComponent(to?.url.hash.slice(1) ?? '');
		if (id && type !== 'popstate') roll?.goTo(id, true);
		roll?.settle();
	});
</script>

{#snippet gap(space: string)}
	<div class="gap" style:--space={space}></div>
{/snippet}

{#snippet scene(id: string)}
	{@const photo = findPhoto(id)}
	{#if photo}
		<div class="scene" data-photo={id} data-ratio={photo.ratio}>
			<canvas aria-hidden="true"></canvas>
			<button
				type="button"
				class="picture"
				aria-label="Open the photograph: {describe(photo)}"
				onclick={() => onphoto(id)}
			>
				<img src={largePhoto(id)} alt={describe(photo)} loading="lazy" />
			</button>
		</div>
	{/if}
{/snippet}

{#snippet cutout(name: string, id: string, what: string, style = '')}
	{#if findPhoto(id)}
		<button
			type="button"
			class="thing {name}"
			data-cutout={name}
			{style}
			aria-label="Open the photograph of {what}"
			onclick={() => onphoto(id)}
		>
			<img src="/scroll/{name}.webp" alt="" /><canvas aria-hidden="true"></canvas>
		</button>
	{/if}
{/snippet}

{#snippet shelf(name: ListName, title: string)}
	{@const { entries, more, total } = shelves[name]}
	{#if entries.length}
		<section class="under" id={name}>
			<h2><Saying saying={WORDS[name]} />{title}</h2>
			<EntryList
				{entries}
				{more}
				{total}
				moreHref={name === 'notes' ? '/blog' : undefined}
				onentry={onproject}
				onmore={() => onlist(name)}
			/>
		</section>
	{/if}
{/snippet}

<div class="handscroll" id="scroll" bind:this={root}>
	<div class="view">
		<div class="far" aria-hidden="true">
			<img class="photo" src={largePhoto(BEYOND)} alt="" />
			<i class="tear"></i>
			<canvas class="drawn"></canvas>
			<img class="sky" src="/scroll/sky.webp" alt="" />
		</div>

		<!-- The paper, read from left to right. A gap is as important as what stands beside it. -->
		<div class="roll">
			<div class="shore-start">
				<h1>Hongbin Miao<span lang="zh-Hant">{NAME.text}</span></h1>
				<div class="boat">
					<img src="/scroll/boat.webp" alt="A person in a yellow kayak" />
					<canvas aria-hidden="true"></canvas>
				</div>
				<Saying saying={WORDS.boat} class="verse" greeting />
				<p class="hint">
					{pressed
						? 'Scroll, and follow the line.'
						: 'Press the water, or scroll and follow the line.'}
				</p>
			</div>
			{@render gap('max(8vw, 124px)')}

			<section class="under about" id="about">
				<h2><Saying saying={WORDS.about} />About</h2>
				<p>{homeIntroduction}</p>
			</section>
			{@render gap('max(5vw, 34px)')}
			<div class="scene" data-photo="portrait" data-ratio={PORTRAIT_RATIO}>
				<canvas aria-hidden="true"></canvas>
				<div class="picture"><img src="/scroll/portrait.jpg" alt="Portrait of Hongbin Miao" /></div>
			</div>
			{@render gap('max(26vw, 150px)')}
			{@render scene(SCENES.about)}
			{@render gap('max(52vw, 360px)')}
			<div class="gap hills" style:--space="max(80vw, 620px)">
				{@render cutout('peaks', '18059766965337839', 'these mountains')}
				<Saying saying={WORDS.peaks} class="verse" />
			</div>
			{@render gap('max(24vw, 150px)')}

			{@render shelf('work', 'Work')}
			{@render gap('max(12vw, 90px)')}
			{@render scene(SCENES.work)}
			<div class="gap" style:--space="max(52vw, 430px)">
				{@render cutout(
					'cat',
					'18394432756132261',
					'this cat',
					'--size: clamp(84px, 14.5svh, 132px); left: 34%'
				)}
				<Saying saying={WORDS.cat} class="verse" />
			</div>

			{@render shelf('life', 'Experience')}
			{@render gap('max(40vw, 300px)')}
			{@render scene(SCENES.life)}
			<div class="gap" style:--space="max(60vw, 560px)">
				{@render cutout(
					'crow',
					'18277509262278660',
					'this crow',
					'--size: clamp(84px, 14svh, 128px); left: 56%'
				)}
			</div>

			<div class="under beside-film"><Saying saying={QUOTE} class="quote" /></div>
			{@render gap('max(9vw, 80px)')}
			{@render scene(SCENES.film)}
			<div class="gap" style:--space="max(58vw, calc(44svh + 230px))">
				{@render cutout(
					'cloud',
					'17913110418555768',
					'this cloud',
					'--size: clamp(230px, 44svh, 400px); left: 12%; top: 12svh'
				)}
				<Saying saying={WORDS.cloud} class="verse" />
			</div>

			{@render shelf('notes', 'Notes')}
			{@render gap('max(6vw, 40px)')}
			{@render scene(SCENES.notes)}
			<div class="gap bridge" style:--space="max(76vw, 790px)">
				{@render cutout(
					'duck',
					'18036325565395300',
					'this duckling',
					'--size: clamp(104px, 18svh, 164px); left: 68%'
				)}
				<Saying saying={WORDS.duck} class="verse" />
			</div>

			{@render shelf('school', 'Education')}
			{@render gap('max(46vw, 380px)')}
			{@render scene(SCENES.school)}
			<div class="gap" style:--space="max(40vw, 360px)">
				{@render cutout(
					'palms',
					'18132509650636699',
					'these palms',
					'--size: clamp(210px, 42svh, 390px); left: 16%'
				)}
			</div>
			<div class="last"></div>
		</div>

		<canvas class="pen" aria-hidden="true"></canvas>
		<button type="button" class="gate" aria-label="Go through the skylight"></button>
	</div>
</div>
