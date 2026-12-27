<script lang="ts" module>
	import type { AlbumPhoto, PhotoGroup } from '$lib/scroll/album';
	import type { Range } from '$lib/scroll/range';

	/** The photograph at hand, and where its dab is on the hills: `y` is above the ground. */
	export type Here = { photo: AlbumPhoto; x: number; y: number; width: number; height: number };
</script>

<script lang="ts">
	import { onMount, untrack, type Snippet } from 'svelte';
	import { describe } from '$lib/scroll/album';
	import { formatMonth } from '$lib/scroll/dates';
	import { clamp, ease, mix } from '$lib/scroll/math';
	import { hillsOn, type Arrangement } from '$lib/scroll/photos';
	import { lay, nearest, paint, pile, seedOf } from '$lib/scroll/range';
	import { Outline } from '$lib/scroll/pen';
	import PenRule from './PenRule.svelte';

	/**
	 * The whole album from far away: a range of hills with one dab of the brush for every photograph,
	 * and the boat on the water in front of it. Wherever the boat is, that is the photograph at hand.
	 * It is a slider: the boat can be pulled, sent by a press on the hills, or rowed with the arrow keys.
	 */
	let {
		by,
		at,
		largest,
		loose = false,
		onmove,
		onpick,
		above,
		below
	}: {
		by: Arrangement;
		/** The photograph the boat is at. */
		at: string;
		/** The longest a dab may be, while there are few of them and the page is wide. */
		largest: number;
		/** The boat first sails past all the hills, and then follows a mouse without being held. */
		loose?: boolean;
		onmove: (id: string) => void;
		/** A press on the photograph at hand. */
		onpick?: () => void;
		above?: Snippet<[Here]>;
		below?: Snippet<[PhotoGroup[], Range]>;
	} = $props();

	/** Room around the canvas, for a dab that reaches past the ends of the line. */
	const EDGE = 30;
	/** How far past the end of the hills the boat sets out. Any more and it would widen a phone's page. */
	const OFF = 10;
	let element: HTMLElement;
	let canvas: HTMLCanvasElement;
	let width = $state(0);
	let height = $state(0);
	let inView = $state(false);
	/** Where the boat is on its first way past the hills. */
	let sailing = $state<number>();

	const groups = $derived(hillsOn(width, by));
	const photos = $derived(groups.flatMap((group) => group.photos));
	const range = $derived.by(() => {
		const counts = groups.map((group) => group.photos.length);
		const longest = Math.min(largest, 9 + width / 45);
		return width && height ? pile(counts, { width, height, largest: longest }) : undefined;
	});
	const found = $derived(photos.findIndex(({ id }) => id === at));
	const index = $derived(Math.max(0, found));
	const here = $derived(range?.dabs[index]);

	/** The dab of the photograph at hand once more, larger and on top of the others. */
	const raised = $derived.by(() => {
		if (!range || !here) return '';
		const shape = new Outline();
		lay(shape, here.x, -here.y, range.size * 1.25, seedOf(photos[index].id));
		return shape.d;
	});

	/** The boat points to where it is going. */
	let ahead = $state(false);
	let last = 0;
	$effect(() => {
		if (!here) return;
		if (here.x !== last) ahead = here.x > last;
		last = here.x;
	});

	// ---- The hills are painted once, and when they are piled up in another way every dab travels there
	let still = false;
	let piled: PhotoGroup[] | undefined;
	let places: { id: string; x: number; y: number; size: number }[] = [];
	$effect(() => {
		const context = canvas.getContext('2d');
		if (!range || !inView || !context) return;
		const { dabs, size, top } = range;
		const first = !piled;
		const seconds = still || piled === groups ? 0 : first ? (loose ? 2.8 : 0) : 1.5;
		piled = groups;
		const before = new Map(places.map((place) => [place.id, place]));
		const goal = untrack(() => here?.x ?? 0);
		// Dabs in front cover those behind them, and the foot of a high hill is lost in mist
		const order = dabs.map((_, i) => i).sort((a, b) => dabs[b].y - dabs[a].y);
		const mist = 0.5 * clamp((top / size - 2.4) / 3);

		const pixels = Math.min(2, devicePixelRatio || 1);
		canvas.width = (width + 2 * EDGE) * pixels;
		canvas.height = (height + 2 * EDGE) * pixels;
		context.setTransform(pixels, 0, 0, pixels, EDGE * pixels, (EDGE + height) * pixels);

		let request = 0;
		let start = 0;
		const frame = (now: number) => {
			start ||= now;
			const time = seconds ? clamp((now - start) / (seconds * 1000)) : 1;
			const boat = first ? mix(width + OFF, goal, ease(time)) : 0;
			places = dabs.map(({ x, y }, i) => {
				const { id } = photos[i];
				const from = before.get(id) ?? { x, y, size };
				const moved = ease(clamp(time * 1.7 - (0.7 * i) / dabs.length));
				return {
					id,
					x: mix(from.x, x, moved),
					y: mix(from.y, y, moved),
					size: mix(from.size, size, moved)
				};
			});
			context.clearRect(-EDGE, -height - EDGE, width + 2 * EDGE, height + 2 * EDGE);
			for (const i of order) {
				const { id, x, y, size } = places[i];
				const grown = first && time < 1 ? clamp((x - boat + 12) / 46) : 1;
				if (!grown) continue;
				paint(context, {
					x,
					y: -y,
					size: size * mix(0.6, 1, grown),
					colour: photos[i].colour,
					seed: seedOf(id),
					alpha: grown * (1 - mist * (1 - clamp((2 * dabs[i].y) / top)))
				});
			}
			if (time < 1) request = requestAnimationFrame(frame);
			if (sailing !== undefined) sailing = time < 1 ? boat : undefined;
		};
		untrack(() => {
			if (first && seconds) sailing = width + OFF;
			if (seconds) request = requestAnimationFrame(frame);
			else frame(1);
		});
		return () => cancelAnimationFrame(request);
	});

	onMount(() => {
		still = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const observer = new IntersectionObserver(
			([entry]) => {
				if (!entry.isIntersecting) return;
				inView = true;
				observer.disconnect();
			},
			{ threshold: 0.4 }
		);
		observer.observe(element);
		return () => observer.disconnect();
	});

	// ---- Hands on the boat
	let press: { x: number; pulled: boolean } | null = null;
	function go(to: number) {
		sailing = undefined;
		const { id } = photos[clamp(to, 0, photos.length - 1)];
		if (id !== at) onmove(id);
	}
	/** On the hills the nearest dab counts; on the water, or once the boat is pulled, only how far along. */
	function reach({ clientX, clientY }: PointerEvent, pulled = false) {
		if (!range) return;
		const box = element.getBoundingClientRect();
		const y = box.top + height - clientY;
		go(nearest(range.dabs, clientX - box.left, pulled || y < 0 ? undefined : y));
	}
	function onpointerdown(event: PointerEvent) {
		if (event.button) return;
		press = { x: event.clientX, pulled: false };
		element.setPointerCapture(event.pointerId);
		// A finger that comes down here may only want to scroll the page
		if (event.pointerType !== 'touch') reach(event);
	}
	function onpointermove(event: PointerEvent) {
		if (press) {
			press.pulled ||= Math.abs(event.clientX - press.x) > 5;
			if (press.pulled) reach(event, true);
			// A mouse that happens to be here does not stop the boat on its first way
		} else if (loose && sailing === undefined && event.pointerType === 'mouse') reach(event);
	}
	function onpointerup(event: PointerEvent) {
		if (press && !press.pulled) {
			// A finger hides the photograph it asks for: there a second press, on the photograph, opens it
			if (event.pointerType === 'touch') reach(event);
			else onpick?.();
		}
		press = null;
	}
	function onkeydown(event: KeyboardEvent) {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		let count = 0;
		const starts = groups.map((group) => (count += group.photos.length) - group.photos.length);
		const to = {
			ArrowRight: index + 1,
			ArrowLeft: index - 1,
			PageDown: starts.find((start) => start > index) ?? count - 1,
			PageUp: starts.findLast((start) => start < index) ?? 0,
			Home: 0,
			End: count - 1
		}[event.key];
		if (to !== undefined) go(to);
		else if (onpick && (event.key === 'Enter' || event.key === ' ')) onpick();
		else return;
		event.preventDefault();
		event.stopPropagation();
	}
</script>

<div class="range">
	<div
		class="water"
		role="slider"
		tabindex="0"
		aria-label={by === 'season' ? 'Photographs, newest first' : 'Photographs by colour'}
		aria-valuemin={1}
		aria-valuemax={photos.length}
		aria-valuenow={index + 1}
		aria-valuetext="{describe(photos[index])}, {formatMonth(photos[index].date)}"
		{onpointerdown}
		{onpointermove}
		{onpointerup}
		onpointercancel={() => (press = null)}
		{onkeydown}
		bind:this={element}
	>
		<div class="far" bind:clientWidth={width} bind:clientHeight={height}>
			<canvas style:inset="-{EDGE}px" aria-hidden="true" bind:this={canvas}></canvas>
		</div>
		<!-- In the album the one long line is the water -->
		{#if !loose}<PenRule />{/if}
		{#if here}
			<div class="rower" class:ahead class:sailing={sailing !== undefined}>
				<img
					src="/scroll/boat.webp"
					alt=""
					draggable="false"
					style:translate="{sailing ?? here.x}px"
				/>
			</div>
		{/if}
	</div>
	{#if range && here && inView && sailing === undefined}
		<div class="over">
			<svg aria-hidden="true"><path class="raised" d={raised} fill={photos[index].colour} /></svg>
			{@render above?.({ photo: photos[index], x: here.x, y: here.y, width, height })}
		</div>
	{/if}
	{#if range}{@render below?.(groups, range)}{/if}
</div>
