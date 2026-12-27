import type { Roll } from './roll';

/** What the menu at the top right needs to know from the page under it. */
export const header = $state({
	/** The part of the scroll that the reader has come to; empty on the water. */
	at: '',
	/** On the way through the skylight the menu steps aside. */
	through: false,
	/** Over the album it stands on a patch of paper, */
	overAlbum: false,
	/** and is there only on the way up. */
	goingDown: false
});

let roll: Roll | null = null;

export function registerRoll(current: Roll | null) {
	roll = current;
	header.at = '';
	header.through = false;
}

/** Go to a section of the page, wherever it is. Returns false when this page does not have it. */
export function goToSection(id: string) {
	if (roll?.goTo(id)) return true;
	const element = document.getElementById(id);
	if (!element) return false;
	const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	element.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
	if (element.tabIndex < 0) element.tabIndex = -1;
	element.focus({ preventScroll: true });
	return true;
}

/** For links to a place on this page. */
export function followHash(event: MouseEvent) {
	if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
	const { hash } = event.currentTarget as HTMLAnchorElement;
	if (hash && goToSection(decodeURIComponent(hash.slice(1)))) event.preventDefault();
}
