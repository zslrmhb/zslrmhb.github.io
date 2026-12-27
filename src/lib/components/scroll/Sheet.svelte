<script lang="ts">
	import type { Snippet } from 'svelte';
	import { pushState } from '$app/navigation';
	import { page } from '$app/state';

	let {
		label,
		class: className = '',
		light = false,
		children,
		onclose,
		onkeydown
	}: {
		label: string;
		class?: string;
		/** A press on the empty paper around the content puts the sheet away. */
		light?: boolean;
		children: Snippet;
		onclose?: () => void;
		onkeydown?: (event: KeyboardEvent) => void;
	} = $props();
	let dialog: HTMLDialogElement;

	// An open sheet is a step in the browser's history, so that Back puts it away instead of leaving
	const id = $props.id();
	const inHistory = $derived(page.state.sheets?.includes(id) ?? false);

	/** A sheet opens with its title in focus, not one of its buttons: mark it with `data-first`. */
	export function open() {
		if (!dialog.open) {
			dialog.showModal();
			pushState(location.href, { sheets: [...(page.state.sheets ?? []), id] });
		}
		dialog.scrollTop = 0;
		dialog.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
	}
	/** Resolves when the page is back where it was before the sheet; wait for it before scrolling. */
	export function close() {
		const back =
			inHistory && new Promise((resolve) => addEventListener('popstate', resolve, { once: true }));
		dialog.close();
		return back;
	}
	function closed() {
		if (inHistory) history.back();
		onclose?.();
	}
	$effect(() => {
		if (!inHistory) dialog.close();
	});
</script>

<dialog
	class="sheet {className}"
	aria-label={label}
	bind:this={dialog}
	onclose={closed}
	onclick={(event) => light && event.target === dialog && close()}
	{onkeydown}
>
	{@render children()}
</dialog>
