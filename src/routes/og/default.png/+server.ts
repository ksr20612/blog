import { renderDefaultOgImage } from "$lib/server/og/post-og-image";
import { site } from "$lib/site";
import type { RequestHandler } from "./$types";

export const prerender = true;
export const trailingSlash = "never";

// 메인 페이지 h1 문구
const HOME_HEADLINE_LINES = [
	"사람을 먼저 생각하는",
	"조금 특이한 개발자의 기록",
];

export const GET: RequestHandler = async () => {
	const png = await renderDefaultOgImage({
		headlineLines: HOME_HEADLINE_LINES,
		description: site.description,
	});

	return new Response(new Uint8Array(png), {
		headers: {
			"Content-Type": "image/png",
			"Cache-Control": "public, max-age=3600",
		},
	});
};
