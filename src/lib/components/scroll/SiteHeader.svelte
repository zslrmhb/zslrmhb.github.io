<script lang="ts">
	import { page } from '$app/state';
	import { notesFrom } from '$lib/scroll/content';
	import { followHash, header } from '$lib/scroll/header.svelte';

	const home = $derived(page.route.id === '/');
	const links = $derived([
		{ label: 'About', href: home ? '#about' : '/#about' },
		{ label: 'Work', href: home ? '#work' : '/#work' },
		{ label: 'Photographs', href: home ? '#photographs' : '/photography' },
		...(!home || notesFrom(page.data.posts ?? []).length
			? [{ label: 'Notes', href: home ? '#notes' : '/blog' }]
			: [])
	]);
	const away = $derived(header.overAlbum ? header.goingDown : header.through);
</script>

<header class="site-header" class:away class:on-paper={header.overAlbum} class:plain={!home}>
	{#if !home}<a class="text-link" href="/">Hongbin Miao</a>{/if}
	<nav aria-label="Main">
		{#each links as { label, href } (label)}
			<a
				class="text-link"
				{href}
				aria-current={page.url.pathname === href ? 'page' : undefined}
				onclick={href.startsWith('#') ? followHash : undefined}>{label}</a
			>
		{/each}
	</nav>
</header>
