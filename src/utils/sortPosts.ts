import type { CollectionEntry } from 'astro:content';

type BlogPost = CollectionEntry<'blog'>;

function extractSemver(post: BlogPost): [number, number, number] | null {
	const titleMatch = post.data.title.match(/v(\d+)\.(\d+)\.(\d+)/i);
	if (titleMatch) {
		return [Number(titleMatch[1]), Number(titleMatch[2]), Number(titleMatch[3])];
	}
	const idMatch = post.id.match(/v(\d+)-(\d+)-(\d+)/i);
	if (idMatch) {
		return [Number(idMatch[1]), Number(idMatch[2]), Number(idMatch[3])];
	}
	return null;
}

/**
 * Sorts blog posts newest-first:
 * 1) pubDate descending
 * 2) Semantic version (major.minor.patch) descending when published on the same date
 * 3) Slug (id) descending fallback
 */
export function sortBlogPosts(posts: BlogPost[]): BlogPost[] {
	return [...posts].sort((a, b) => {
		const dateDiff = b.data.pubDate.valueOf() - a.data.pubDate.valueOf();
		if (dateDiff !== 0) {
			return dateDiff;
		}

		const verA = extractSemver(a);
		const verB = extractSemver(b);
		if (verA && verB) {
			for (let i = 0; i < 3; i += 1) {
				if (verB[i] !== verA[i]) {
					return verB[i] - verA[i];
				}
			}
		} else if (verB && !verA) {
			return 1;
		} else if (verA && !verB) {
			return -1;
		}

		return b.id.localeCompare(a.id);
	});
}
