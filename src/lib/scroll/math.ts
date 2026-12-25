export const TAU = Math.PI * 2;
export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const mix = (from: number, to: number, share: number) => from + (to - from) * share;
/** Slow at both ends. Expects 0 to 1. */
export const ease = (t: number) => t * t * (3 - 2 * t);
export const step = (from: number, to: number, value: number) =>
	ease(clamp((value - from) / (to - from)));

/** The same "random" number every time for the same input, so drawings never change between visits. */
export function random(n: number) {
	const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
	return s - Math.floor(s);
}

/** Smooth drift between -1 and 1. */
export function noise(x: number) {
	const whole = Math.floor(x);
	return mix(random(whole), random(whole + 1), ease(x - whole)) * 2 - 1;
}
