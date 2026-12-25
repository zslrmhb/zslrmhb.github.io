import path from 'node:path';
import visit from 'unist-util-visit';
import remarkInteractive from './scripts/remark-interactive.js';
import remarkReferences from './scripts/remark-references.js';

const layoutPath = path.resolve(process.cwd(), 'src/lib/components/markdown/BlogLayout.svelte');

/** @type {import('mdsvex').MdsvexOptions} */
export default {
	extensions: ['.md', '.svx'],
	layout: { _: layoutPath }, // absolute FS path like /Users/you/.../src/lib/layouts/BlogLayout.svelte
	remarkPlugins: [remarkReferences, remarkInteractive],
	rehypePlugins: [rehypeCustomComponents]
};

function rehypeCustomComponents() {
	return async (tree) => {
		const hTags = [
			'h1',
			'h2',
			'h3',
			'h4',
			'h5',
			'h6',
			'Components.h1',
			'Components.h2',
			'Components.h3',
			'Components.h4',
			'Components.h5',
			'Components.h6'
		];
		const seen = new Map();

		visit(tree, (node) => {
			if (
				node?.type === 'element' &&
				node.tagName === 'a' &&
				String(node.properties?.href ?? '').startsWith('#')
			) {
				node.properties.className ??= [];
				if (!node.properties.className.includes('citation'))
					node.properties.className.push('in-page-reference');
			}

			// A list of links reads better without bullets
			if (node?.type === 'element' && node.tagName === 'ul' && isLinkList(node)) {
				node.properties ??= {};
				node.properties.className = [...(node.properties.className ?? []), 'links'];
			}

			// Check h tags, and pass some extra parameters to the custom components.
			if (node?.type === 'element' && hTags.includes(node?.tagName)) {
				const text = getTextContent(node);
				const base = slugify(text) || 'section';
				const count = seen.get(base) ?? 0;
				seen.set(base, count + 1);

				node.properties ??= {};
				node.properties.id ??= count === 0 ? base : `${base}-${count + 1}`;
				node.properties.headerTag = node.tagName.split('.')[1];
			}
		});
	};
}

/** Every item is a link, with at most a remark (a quote) or a list under it. */
function isLinkList(list) {
	const solid = (node) =>
		node.children.filter((child) => child.type !== 'text' || child.value.trim());
	const items = solid(list);
	return (
		items.length > 0 &&
		items.every((item) => {
			const [first, ...rest] = solid(item).flatMap((child) =>
				child.tagName === 'p' ? solid(child) : [child]
			);
			return (
				first?.tagName === 'a' &&
				rest.every((child) => ['blockquote', 'ul', 'ol'].includes(child.tagName))
			);
		})
	);
}

function getTextContent(node) {
	if (!node) return '';
	if (node.type === 'text' || node.type === 'inlineCode') return node.value ?? '';
	if (!Array.isArray(node.children)) return '';

	return node.children.map(getTextContent).join(' ');
}

function slugify(value) {
	return String(value)
		.toLowerCase()
		.trim()
		.replace(/['"]/g, '')
		.replace(/[^\p{Letter}\p{Number}\s-]/gu, '')
		.replace(/\s+/g, '-')
		.replace(/-+/g, '-')
		.replace(/^-|-$/g, '');
}
