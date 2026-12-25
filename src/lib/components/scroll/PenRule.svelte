<script lang="ts">
	import { onMount } from 'svelte';
	import { ruleAcross } from '$lib/scroll/rule';

	/** Any number; it decides which way the line wavers. */
	let { turn = 0 }: { turn?: number } = $props();
	let element: HTMLElement;
	let width = $state(0);

	onMount(() => {
		const observer = new ResizeObserver(() => (width = element.clientWidth));
		observer.observe(element);
		return () => observer.disconnect();
	});
</script>

<div class="pen-rule" aria-hidden="true" bind:this={element}>
	{#if width}
		<svg class="pen-lines" viewBox="0 0 {width} 20">
			<path pathLength="1400" d={ruleAcross(width, turn)} />
		</svg>
	{/if}
</div>
