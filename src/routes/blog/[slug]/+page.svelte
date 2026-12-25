<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import TableOfContents from '$lib/components/blog/TableOfContents.svelte';
	import SiteFooter from '$lib/components/scroll/SiteFooter.svelte';
	import { formatDate } from '$lib/utils';

	let { data } = $props();
	/** Whether the reader came from another page of this site, and can simply go back to it. */
	let cameFromHere = $state(false);
	afterNavigate(({ from, to, type }) => {
		if (type === 'link' && to?.route.id === '/blog/[slug]') cameFromHere = Boolean(from);
	});
</script>

<svelte:head>
	<title>{data.meta.title} · Hongbin Miao</title>
	<meta property="og:type" content="article" />
	<meta name="author" content={data.meta.author ?? 'Hongbin Miao'} />
	<meta name="description" content={data.meta.summary ?? data.meta.description ?? ''} />
	{#if data.meta.published !== true}<meta name="robots" content="noindex,nofollow" />{/if}
</svelte:head>

{#key data.slug}
	<main id="main" class="note">
		<a
			class="text-link close"
			href="/blog"
			onclick={(event) => {
				if (!cameFromHere) return;
				if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
				event.preventDefault();
				history.back();
			}}>{cameFromHere ? 'Close' : 'All notes'}</a
		>
		<h1>{data.meta.title}</h1>
		<p>{data.meta.summary ?? data.meta.description}</p>
		<p class="date">
			{data.meta.published ? formatDate(data.meta.date) : 'Design sample · Not published'}
		</p>
		<TableOfContents title={data.meta.title} />
		<article class="note-body"><data.content /></article>
	</main>
{/key}
<SiteFooter />
