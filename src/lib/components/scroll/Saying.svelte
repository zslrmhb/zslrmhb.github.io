<script lang="ts">
	import type { Saying } from '$lib/scroll/words';

	let { saying, class: className = '' }: { saying: Saying; class?: string } = $props();
	let open = $state(false);
	let element: HTMLElement;
</script>

<svelte:document
	onclick={(event) => {
		if (open && !element.contains(event.target as Node)) open = false;
	}}
	onkeydown={(event) => {
		if (event.key === 'Escape') open = false;
	}}
/>

<span class="saying {className}" class:on={open} bind:this={element}>
	<button type="button" lang="zh-Hant" aria-expanded={open} onclick={() => (open = !open)}
		>{saying.text}</button
	><span class="meaning"
		>{saying.meaning}{#if saying.source}<i>{saying.source}</i>{/if}</span
	>
</span>
