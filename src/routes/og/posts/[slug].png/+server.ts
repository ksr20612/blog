import { error } from "@sveltejs/kit";
import { renderPostOgImage } from "$lib/server/og/post-og-image";
import { getPosts } from "$lib/server/posts";
import type { EntryGenerator, RequestHandler } from "./$types";

export const prerender = true;
export const trailingSlash = "never";

export const entries: EntryGenerator = () => {
	return getPosts().map((post) => ({ slug: post.slug }));
};

export const GET: RequestHandler = async ({ params }) => {
	const post = getPosts().find((item) => item.slug === params.slug);

	if (!post) {
		error(404, "글을 찾을 수 없어요.");
	}

	const png = await renderPostOgImage(post);

	return new Response(new Uint8Array(png), {
		headers: {
			"Content-Type": "image/png",
			"Cache-Control": "public, max-age=3600",
		},
	});
};
