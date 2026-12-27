<script lang="ts">
	import { tick } from 'svelte';
	import { work, type Entry } from '$lib/scroll/content';
	import { frameAround } from '$lib/scroll/rule';
	import { drawProject } from '$lib/scroll/project-line';
	import Sheet from './Sheet.svelte';

	let sheet: Sheet;
	let index = $state(-1);
	const project = $derived(work[index]);
	let canvas = $state<HTMLCanvasElement>();
	let frame = $state({ width: 0, height: 0 });
	/** Width over height of the clip or picture, once it is known. */
	let ratio = $state(0);
	let still = $state(false);

	export async function open(entry: Entry) {
		still = matchMedia('(prefers-reduced-motion: reduce)').matches;
		index = work.findIndex((item) => item === entry);
		await tick();
		sheet.open();
	}
	function turn(by: number) {
		index = (index + by + work.length) % work.length;
	}

	// The drawing from the scroll again, larger, and once more when the window changes
	$effect(() => {
		if (!canvas || !project) return;
		let stop = drawProject(canvas, project, still);
		let width = canvas.clientWidth;
		const observer = new ResizeObserver(() => {
			if (!canvas || canvas.clientWidth === width) return;
			width = canvas.clientWidth;
			stop();
			stop = drawProject(canvas, project, still);
		});
		observer.observe(canvas);
		return () => {
			observer.disconnect();
			stop();
		};
	});
</script>

<Sheet bind:this={sheet} label="Project" class="project-sheet" onclose={() => (index = -1)}>
	{#if project}
		<button type="button" class="text-link close" onclick={() => sheet.close()}>Close</button>
		{#key project}
			<div class="stage">
				{#if project.video || project.image}
					<figure
						class:loaded={ratio}
						style:--ratio={ratio || undefined}
						bind:clientWidth={frame.width}
						bind:clientHeight={frame.height}
					>
						{#if project.video}
							<video
								src={project.video}
								muted
								loop
								playsinline
								autoplay={!still}
								controls={still}
								aria-label="Demo of {project.title}"
								onloadeddata={({ currentTarget: video }) =>
									(ratio = video.videoWidth / video.videoHeight)}
							></video>
						{:else}
							<img
								src={project.image}
								alt={project.title}
								onload={({ currentTarget }) => {
									const image = currentTarget as HTMLImageElement;
									ratio = image.naturalWidth / image.naturalHeight;
								}}
							/>
						{/if}
						{#if ratio && frame.width}
							<svg class="brush-lines" viewBox="0 0 {frame.width} {frame.height}" aria-hidden="true"
								><path d={frameAround(frame.width, frame.height)} /></svg
							>
						{/if}
					</figure>
				{/if}
				<canvas aria-hidden="true" bind:this={canvas}></canvas>
			</div>
			<div class="words">
				<div>
					<h2 tabindex="-1" data-first>{project.title}</h2>
					<p>{project.text}</p>
				</div>
				<div class="aside">
					<p>{project.tools}</p>
					<p>{project.dates}</p>
				</div>
				<div class="actions">
					{#if project.code}<a class="text-link" href={project.code}>See the code</a>{/if}
					<button type="button" class="text-link" onclick={() => turn(-1)}>Previous</button>
					<button type="button" class="text-link" onclick={() => turn(1)}>Next</button>
				</div>
			</div>
		{/key}
	{/if}
</Sheet>
