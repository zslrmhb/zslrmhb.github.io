<script lang="ts">
	import { onMount } from 'svelte';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { isTerminalHeading, numberHeadings, readingLine, type TocHeading } from '$lib/blog/toc';
	import { noise } from '$lib/scroll/math';
	import { hand, outline } from '$lib/scroll/pen';

	/**
	 * The contents of a note, made from its own headings. On wide screens one short brush mark for each
	 * heading floats at the left and opens into the list; on small ones it is a line that unfolds.
	 */
	let { title = 'This note' }: { title?: string } = $props();

	let headings = $state<TocHeading[]>([]);
	let elements: HTMLElement[] = [];
	let active = $state(0);
	let open = $state(false);
	let unfolded = $state(false);
	/** A part that was asked for stays marked until the reader moves on. */
	let pinned = -1;
	let landed = false;

	let aside = $state<HTMLElement>();
	let list = $state<HTMLElement>();
	let marks = $state<HTMLElement[]>([]);
	let dot = $state(0);

	const mark = (index: number) =>
		outline(
			hand(
				[
					[1, 2 + noise(index * 1.7) * 0.7],
					[15, 2 + noise(index * 2.3 + 5) * 0.9],
					[29, 2 + noise(index * 1.1 + 9) * 0.7]
				].flat(),
				{ width: 0.95, jitter: 0.35, step: 3 }
			)
		);

	function follow() {
		if (!elements.length) return;
		const { scrollHeight } = document.documentElement;
		const line = readingLine(innerHeight, scrollY, scrollHeight - innerHeight);
		let next = 0;
		elements.forEach((element, index) => {
			if (element.getBoundingClientRect().top <= line + 1) next = index;
		});
		active = pinned >= 0 ? pinned : next;
	}

	// The dot moves to the current mark, and the open list keeps the current part in sight
	$effect(() => {
		const current = marks[active];
		if (current) dot = current.offsetTop + current.offsetHeight / 2;
		if (!list || aside?.matches(':hover')) return;
		const link = list.querySelectorAll<HTMLElement>('a')[active];
		if (link) list.scrollTop = link.offsetTop - list.clientHeight / 2;
	});

	function go(event: MouseEvent, index: number) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		const target = elements[index];
		const link = event.currentTarget as HTMLElement;
		pinned = index;
		landed = open = unfolded = false;
		const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
		// The fold above the text has just closed, so measure once it has
		requestAnimationFrame(() => {
			scrollTo({
				top: scrollY + target.getBoundingClientRect().top - Math.min(110, innerHeight * 0.16),
				behavior: still ? 'instant' : 'smooth'
			});
			follow();
		});
		replaceState(`#${headings[index].id}`, page.state);
		if (event.detail) link.blur();
		else {
			target.tabIndex = -1;
			target.focus({ preventScroll: true });
		}
	}

	onMount(() => {
		elements = [...document.querySelectorAll<HTMLElement>('.note-body :is(h2, h3)')];
		headings = numberHeadings(
			elements.map((element, index) => ({
				id: (element.id ||= `part-${index + 1}`),
				text: element.textContent?.trim() ?? '',
				level: element.tagName === 'H3' ? 3 : 2
			}))
		);

		let frame = 0;
		const soon = () => {
			frame ||= requestAnimationFrame(() => {
				frame = 0;
				follow();
			});
		};
		const release = () => {
			pinned = -1;
			landed = false;
		};
		const stop = new AbortController();
		const options = { signal: stop.signal, passive: true };
		const onscroll = () => {
			if (landed) release();
			soon();
		};
		addEventListener('scroll', onscroll, options);
		document.addEventListener('scrollend', () => (landed = pinned >= 0), options);
		addEventListener('resize', soon, options);
		for (const kind of ['pointerdown', 'wheel', 'touchmove', 'keydown'])
			addEventListener(kind, release, options);
		addEventListener(
			'pointerdown',
			(event) => {
				if (!aside?.contains(event.target as Node)) open = false;
			},
			options
		);
		follow();
		return () => {
			stop.abort();
			cancelAnimationFrame(frame);
		};
	});
</script>

{#snippet parts()}
	<ol>
		{#each headings as heading, index (heading.id)}
			<li
				class:sub={heading.level === 3 && !isTerminalHeading(heading.text)}
				class:terminal={isTerminalHeading(heading.text)}
			>
				<a
					href="#{heading.id}"
					aria-current={active === index ? 'location' : undefined}
					onclick={(event) => go(event, index)}
				>
					{#if heading.number}<span>{heading.number}</span>{/if}<em>{heading.text}</em>
				</a>
			</li>
		{/each}
	</ol>
{/snippet}

{#if headings.length > 1}
	<aside
		class="toc"
		class:open
		aria-label="On this page"
		style:--count={headings.length}
		bind:this={aside}
		onpointerleave={(event) => {
			if (event.pointerType === 'mouse') open = false;
		}}
	>
		<button
			class="marks"
			type="button"
			aria-label="On this page"
			onclick={(event) => {
				// A pointer over the marks is enough, a finger taps them; from the keyboard, Enter goes to the current part
				if (event.detail) {
					open = true;
					event.currentTarget.blur();
				} else list?.querySelector<HTMLElement>('[aria-current]')?.focus();
			}}
		>
			<b style:translate="0 {dot}px"></b>
			{#each headings as heading, index (heading.id)}
				<i
					class:sub={heading.level === 3}
					class:on={active === index}
					style:--turn={Math.min(index, 16)}
					bind:this={marks[index]}
					><svg viewBox="0 0 30 4" preserveAspectRatio="none" aria-hidden="true"
						><path d={mark(index)} /></svg
					></i
				>
			{/each}
		</button>
		<nav aria-label="Contents of {title}" bind:this={list}>
			<p>On this page</p>
			{@render parts()}
		</nav>
		<details bind:open={unfolded}>
			<summary>On this page<span>{headings[active]?.text}</span></summary>
			{@render parts()}
		</details>
	</aside>
{/if}
