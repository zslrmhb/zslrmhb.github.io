<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		label,
		class: className = '',
		children,
		onclose,
		onkeydown
	}: {
		label: string;
		class?: string;
		children: Snippet;
		onclose?: () => void;
		onkeydown?: (event: KeyboardEvent) => void;
	} = $props();
	let dialog: HTMLDialogElement;

	/** A sheet opens with its title in focus, not one of its buttons: mark it with `data-first`. */
	export function open() {
		if (!dialog.open) dialog.showModal();
		dialog.scrollTop = 0;
		dialog.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
	}
	export function close() {
		dialog.close();
	}
</script>

<dialog class="sheet {className}" aria-label={label} bind:this={dialog} {onclose} {onkeydown}>
	{@render children()}
</dialog>
