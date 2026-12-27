<script lang="ts">
	import { page } from '$app/state';
	import { notesFrom } from '$lib/scroll/content';
	import { followHash, header } from '$lib/scroll/header.svelte';

	const home = $derived(page.route.id === '/');
	// In the order of the scroll, so that the underline moves along with the reader
	const links = $derived([
		{ label: 'About', href: home ? '#about' : '/#about' },
		{ label: 'Work', href: home ? '#work' : '/#work' },
		...(!home || notesFrom(page.data.posts ?? []).length
			? [{ label: 'Notes', href: home ? '#notes' : '/blog' }]
			: []),
		{ label: 'Photographs', href: home ? '#photographs' : '/photography' }
	]);
	const at = $derived(header.overAlbum ? '#photographs' : `#${header.at}`);
	const current = (href: string) => {
		if (home) return href === at ? 'location' : undefined;
		return page.url.pathname === href ? 'page' : undefined;
	};
	const away = $derived(header.overAlbum ? header.goingDown : header.through);
</script>

<header class="site-header" class:away class:on-paper={header.overAlbum} class:plain={!home}>
	{#if !home}<a class="text-link" href="/">Hongbin Miao</a>{/if}
	<nav aria-label="Main">
		{#each links as { label, href } (label)}
			<a
				class="text-link"
				{href}
				aria-current={current(href)}
				onclick={href.startsWith('#') ? followHash : undefined}>{label}</a
			>
		{/each}
	</nav>
</header>
