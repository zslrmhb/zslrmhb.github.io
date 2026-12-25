<script lang="ts">
	import { tick } from 'svelte';
	import { life, school, work, type Entry, type ListName } from '$lib/scroll/content';
	import { WORDS } from '$lib/scroll/words';
	import Saying from './Saying.svelte';
	import Sheet from './Sheet.svelte';
	import YearShelves from './YearShelves.svelte';

	/** Every entry of a list that has outgrown the scroll. Notes have a page of their own. */
	let { onproject }: { onproject: (project: Entry) => void } = $props();

	const LISTS = {
		work: { title: 'Work', entries: work },
		life: { title: 'Experience', entries: life },
		school: { title: 'Education', entries: school }
	};
	let sheet: Sheet;
	let name = $state<keyof typeof LISTS>();

	export async function open(list: ListName) {
		if (list === 'notes') return;
		name = list;
		await tick();
		sheet.open();
	}
</script>

<Sheet bind:this={sheet} label="All" class="list-sheet" onclose={() => (name = undefined)}>
	{#if name}
		<button type="button" class="text-link close" onclick={() => sheet.close()}>Close</button>
		<div class="sheet-page">
			<h2 class="title" tabindex="-1" data-first>
				<Saying saying={WORDS[name]} />{LISTS[name].title}
			</h2>
			<YearShelves entries={LISTS[name].entries} level={3} onentry={onproject} />
		</div>
	{/if}
</Sheet>
