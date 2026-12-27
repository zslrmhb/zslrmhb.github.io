<script lang="ts">
	import Meta from '@/components/Meta.svelte';
	import Album from '$lib/components/scroll/Album.svelte';
	import Handscroll from '$lib/components/scroll/Handscroll.svelte';
	import ListSheet from '$lib/components/scroll/ListSheet.svelte';
	import PhotoSheet from '$lib/components/scroll/PhotoSheet.svelte';
	import ProjectSheet from '$lib/components/scroll/ProjectSheet.svelte';
	import { notesFrom } from '$lib/scroll/content';
	import type { Arrangement } from '$lib/scroll/photos';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let photoSheet: PhotoSheet;
	let projectSheet: ProjectSheet;
	let listSheet: ListSheet;
	const onphoto = (id: string, by?: Arrangement) => photoSheet.open(id, by);
</script>

<Meta />

<main id="main">
	<Handscroll
		notes={notesFrom(data.posts)}
		{onphoto}
		onproject={(project) => projectSheet.open(project)}
		onlist={(name) => listSheet.open(name)}
	/>
	<Album {onphoto} />
</main>

<ListSheet bind:this={listSheet} onproject={(project) => projectSheet.open(project)} />
<PhotoSheet bind:this={photoSheet} />
<ProjectSheet bind:this={projectSheet} />
