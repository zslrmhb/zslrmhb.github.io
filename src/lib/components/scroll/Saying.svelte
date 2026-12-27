<script lang="ts">
	import { onMount } from 'svelte';
	import type { Saying } from '$lib/scroll/words';

	let {
		saying,
		class: className = '',
		greeting = false
	}: {
		saying: Saying;
		class?: string;
		/** Shows its English once without being asked, so that the reader knows it is there. */
		greeting?: boolean;
	} = $props();
	let open = $state(false);
	let element: HTMLElement;
	let timers: number[] = [];

	function press() {
		timers.forEach(clearTimeout);
		open = !open;
	}

	onMount(() => {
		if (greeting && scrollY < 10)
			timers = [
				window.setTimeout(() => (open = true), 2400),
				window.setTimeout(() => (open = false), 8400)
			];
		return () => timers.forEach(clearTimeout);
	});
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
	<button type="button" lang="zh-Hant" aria-expanded={open} onclick={press}
		><span class="line"
			>{saying.text}{#if saying.by}<span class="by">{saying.by}</span>{/if}</span
		></button
	><span class="meaning"
		>{saying.meaning}{#if saying.source}<i>{saying.source}</i>{/if}</span
	>
</span>
