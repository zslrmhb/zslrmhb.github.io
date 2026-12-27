// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		interface PageState {
			/** The sheets lying open on the page, the top one last. */
			sheets?: string[];
		}
		// interface Platform {}
	}
}

export {};
