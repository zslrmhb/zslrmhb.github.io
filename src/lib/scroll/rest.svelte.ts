/**
 * The last photograph the boat stayed at for a moment. While it moves fast only the brush keeps up, and
 * the photographs it passes are never loaded. Call it while a component is being set up.
 */
export function atRest(at: () => string) {
	let rested = $state('');
	$effect(() => {
		const id = at();
		const timer = setTimeout(() => (rested = id), 130);
		return () => clearTimeout(timer);
	});
	return {
		get id() {
			return rested;
		}
	};
}
