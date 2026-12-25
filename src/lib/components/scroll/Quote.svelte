<script lang="ts">
	import { QUOTE } from '$lib/scroll/words';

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

<div class="quote saying" class:on={open} bind:this={element}>
	<button type="button" lang="zh-Hans" aria-expanded={open} onclick={() => (open = !open)}
		>{QUOTE.line}<span class="by">{QUOTE.by}</span></button
	><span class="meaning">{QUOTE.meaning}<i>{QUOTE.source}</i></span>
</div>
