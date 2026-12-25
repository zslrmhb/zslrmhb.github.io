import type { PageLoad } from './$types';
import type { Post } from '$lib/types';

export const load: PageLoad = async ({ fetch }) => {
	const response = await fetch('/api/content');
	const posts: Post[] = response.ok ? await response.json() : [];
	return { posts };
};
