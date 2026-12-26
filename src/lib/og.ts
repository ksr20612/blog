export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

export function postOgImagePath(slug: string) {
	return `/og/posts/${slug}.png`;
}
