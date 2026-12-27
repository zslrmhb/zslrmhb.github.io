<script lang="ts">
	import { onMount } from 'svelte';
	import { clamp, mix } from '$lib/scroll/math';
	import { Drawing, hand, outline, type Path } from '$lib/scroll/pen';
	import { penDrawing, strokesOf } from '$lib/scroll/photos';

	/**
	 * A photograph as the brush sees it. `beyond` also draws the lines that carry on past its edges;
	 * they stay, while the drawing goes once the photograph has `covered` it.
	 */
	let {
		id,
		beyond = false,
		covered = false,
		pace = 2300
	}: {
		id: string;
		beyond?: boolean;
		covered?: boolean;
		/** How long the brush takes, in milliseconds. */
		pace?: number;
	} = $props();
	let canvas = $state<HTMLCanvasElement>();
	let past = $state({ width: 0, height: 0, d: '' });

	onMount(() => {
		let request = 0;
		let gone = false;
		void penDrawing(id).then((drawing) => {
			if (!drawing || !canvas || gone) return;
			const { clientWidth: width, clientHeight: height } = canvas;
			const weight = clamp(width / 600, 0.65, 1.05);
			const brush = (path: Path) =>
				hand(
					path.map((value) => (value * width) / 1000),
					{ width: weight, jitter: 0.5, step: 4 }
				);

			if (beyond) {
				const lines = drawing.e.filter((_, i) => i % 2 === 0 || drawing.e.length < 7);
				const d = lines.map(([x, y, , , endX, endY]) =>
					outline(brush([x, y, mix(x, endX, 0.62), mix(y, endY, 0.62)]))
				);
				past = { width, height, d: d.join('') };
			}

			const pixels = Math.min(2, devicePixelRatio || 1);
			canvas.width = width * pixels;
			canvas.height = height * pixels;
			const context = canvas.getContext('2d');
			if (!context) return;
			context.setTransform(pixels, 0, 0, pixels, 0, 0);
			const strokes = new Drawing(context, strokesOf(drawing).map(brush));
			const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
			const start = performance.now();
			const frame = (now: number) => {
				if (strokes.to(still ? 1 : (now - start) / pace)) request = requestAnimationFrame(frame);
			};
			request = requestAnimationFrame(frame);
		});
		return () => {
			gone = true;
			cancelAnimationFrame(request);
		};
	});
</script>

{#if !covered}<canvas class="pen-lines" aria-hidden="true" bind:this={canvas}></canvas>{/if}
{#if past.d}
	<svg class="brush-lines" viewBox="0 0 {past.width} {past.height}" aria-hidden="true"
		><path d={past.d} /></svg
	>
{/if}
