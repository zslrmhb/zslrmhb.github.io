<script lang="ts">
	import { PERSONAL_INFO } from '$lib/data/personal_info';
	import PenRule from './PenRule.svelte';

	const { GitHub, LinkedIn } = PERSONAL_INFO.contact.social;
</script>

<footer class="site-footer">
	<PenRule />
	<nav aria-label="Elsewhere">
		<a class="text-link" href={GitHub.url}>GitHub</a>
		<a class="text-link" href={LinkedIn.url}>LinkedIn</a>
		<a class="text-link" href="/">Back to the beginning</a>
	</nav>
</footer>
