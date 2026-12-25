<script lang="ts">
	import { onNavigate } from '$app/navigation';
	import SiteHeader from '$lib/components/scroll/SiteHeader.svelte';
	import { page } from '$app/state';
	import '../app.css';

	let { children } = $props();

	/** A note is a loose sheet: it has its own way out instead of the menu. */
	const reading = $derived(page.route.id === '/blog/[slug]');

	// One page fades into the next, the way the sheets do
	onNavigate((navigation) => {
		if (
			!document.startViewTransition ||
			navigation.from?.url.pathname === navigation.to?.url.pathname
		)
			return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
</script>

<a class="skip" href="#main">Skip to content</a>
<div class="grain" aria-hidden="true"></div>
{#if !reading}<SiteHeader />{/if}
{@render children()}
