<script lang="ts">
	import { mix } from '$lib/scroll/math';
	import { penDrawing } from '$lib/scroll/photos';
	import type { PenDrawing } from '$lib/scroll/trace.js';

	/** `beyond` also draws the lines that carry on past the edges of the picture. */
	let { id, beyond = false }: { id: string; beyond?: boolean } = $props();

	const strokes = (drawing: PenDrawing) =>
		drawing.l.map(([x, y, ...steps]) => `M${x} ${y}l${steps.join(' ')}`).join('');
	const past = (drawing: PenDrawing) =>
		drawing.e
			.filter((_, i) => i % 2 === 0 || drawing.e.length < 7)
			.map(([x, y, , , endX, endY]) => `M${x} ${y}L${mix(x, endX, 0.62)} ${mix(y, endY, 0.62)}`);
</script>

{#await penDrawing(id) then drawing}
	{#if drawing}
		<svg class="pen-lines" viewBox="0 0 1000 {drawing.h}" aria-hidden="true">
			<path d={strokes(drawing)} />
			{#if beyond}
				{#each past(drawing) as line (line)}<path class="beyond" d={line} />{/each}
			{/if}
		</svg>
	{/if}
{/await}
