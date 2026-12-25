<script lang="ts">
	import Saying from '$lib/components/scroll/Saying.svelte';
	import SiteFooter from '$lib/components/scroll/SiteFooter.svelte';
	import YearShelves from '$lib/components/scroll/YearShelves.svelte';
	import { notesIntroduction } from '$lib/data/landing';
	import { notesFrom } from '$lib/scroll/content';
	import { WORDS } from '$lib/scroll/words';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Notes — Hongbin Miao</title>
	<meta
		name="description"
		content="Notes and resources from Hongbin Miao on AI, engineering, and learning."
	/>
</svelte:head>

<main id="main" class="plain-page">
	<h1 class="title"><Saying saying={WORDS.notes} />Notes</h1>
	<p class="introduction">{notesIntroduction}</p>
	{#if data.posts.length}
		<YearShelves entries={notesFrom(data.posts)} />
	{:else}
		<p class="nothing">No published posts yet.</p>
	{/if}
</main>
<SiteFooter />
