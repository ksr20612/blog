import { Resvg } from "@resvg/resvg-js";
import pretendardBold from "pretendard/dist/web/static/woff/Pretendard-Bold.woff?inline";
import pretendardMedium from "pretendard/dist/web/static/woff/Pretendard-Medium.woff?inline";
import pretendardRegular from "pretendard/dist/web/static/woff/Pretendard-Regular.woff?inline";
import satori from "satori";
import { site } from "$lib/site";
import type { PostMeta } from "$lib/types";
import logoPng from "./logo.png?inline";

export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

export function postOgImagePath(slug: string) {
	return `/og/posts/${slug}.png`;
}

// 블로그 다크 테마 토큰 (layout.css .dark)
const C = {
	background: "#0a0a0a",
	foreground: "#fafafa",
	primary: "#3a9d4c",
	mutedForeground: "#a1a1a1",
} as const;

const PADDING_X = 72;
const TEXT_WIDTH = 760;

type OgPost = Pick<PostMeta, "title" | "description">;

function fromBase64(dataUri: string) {
	return Buffer.from(dataUri.slice(dataUri.indexOf(",") + 1), "base64");
}

let fonts:
	| { name: string; data: Buffer; weight: 400 | 500 | 700; style: "normal" }[]
	| undefined;

function getFonts() {
	fonts ??= [
		{
			name: "Pretendard",
			data: fromBase64(pretendardRegular),
			weight: 400,
			style: "normal",
		},
		{
			name: "Pretendard",
			data: fromBase64(pretendardMedium),
			weight: 500,
			style: "normal",
		},
		{
			name: "Pretendard",
			data: fromBase64(pretendardBold),
			weight: 700,
			style: "normal",
		},
	];
	return fonts;
}

const EMOJI_PATTERN =
	/\p{Extended_Pictographic}|\p{Emoji_Modifier}|\uFE0F|\uFE0E|\u200D|\u200B|\u200C|\u2060/gu;

/** 폰트에 없는 이모지와 보이지 않는 문자를 걷어내요. */
export function cleanOgText(text: string) {
	return text.replace(EMOJI_PATTERN, "").replace(/\s+/g, " ").trim();
}

function charWidth(char: string, size: number, bold: boolean) {
	const code = char.codePointAt(0) ?? 0;
	const k = bold ? 1.04 : 1;

	if (code > 0x2e80) return size * 0.97 * k;
	if (/[A-Z]/.test(char)) return size * 0.7 * k;
	if (/[0-9]/.test(char)) return size * 0.6 * k;
	if (/[a-z]/.test(char)) return size * 0.56 * k;
	if (char === " ") return size * 0.28;
	return size * 0.4;
}

function textWidth(text: string, size: number, bold = true) {
	let total = 0;
	for (const char of text) total += charWidth(char, size, bold);
	return total;
}

function wrapText(text: string, size: number, maxWidth: number, bold = true) {
	const lines: string[] = [];
	let current = "";

	for (const word of text.split(" ")) {
		const candidate = current ? `${current} ${word}` : word;

		if (textWidth(candidate, size, bold) <= maxWidth) {
			current = candidate;
			continue;
		}

		if (current) lines.push(current);
		current = word;

		// 한 단어가 한 줄보다 길면 글자 단위로 잘라요.
		while (textWidth(current, size, bold) > maxWidth) {
			let end = 1;
			while (
				end < current.length &&
				textWidth(current.slice(0, end + 1), size, bold) <= maxWidth
			) {
				end++;
			}
			lines.push(current.slice(0, end));
			current = current.slice(end);
		}
	}

	if (current) lines.push(current);
	return lines;
}

/** 줄 수는 유지하면서 줄 길이가 고르게 되도록 줄바꿈 위치를 맞춰요. */
function balanceLines(text: string, size: number, maxWidth: number) {
	const lines = wrapText(text, size, maxWidth);
	if (lines.length < 2) return lines;

	let best = lines;
	let bestScore = Number.POSITIVE_INFINITY;

	for (let width = maxWidth; width >= maxWidth * 0.6; width -= 8) {
		const candidate = wrapText(text, size, width);
		if (candidate.length !== lines.length) break;

		const widths = candidate.map((line) => textWidth(line, size));
		const score = Math.max(...widths) - Math.min(...widths);

		if (score < bestScore) {
			bestScore = score;
			best = candidate;
		}
	}

	return best;
}

function clampLines(lines: string[], max: number) {
	if (lines.length <= max) return lines;

	const clamped = lines.slice(0, max);
	clamped[max - 1] = `${clamped[max - 1].replace(/[\s,.:;-]+$/, "")}…`;
	return clamped;
}

function layoutTitle(title: string) {
	const steps: [size: number, maxLines: number][] = [
		[68, 2],
		[62, 3],
		[56, 3],
		[50, 3],
		[46, 4],
	];

	for (const [size, maxLines] of steps) {
		if (wrapText(title, size, TEXT_WIDTH).length <= maxLines) {
			return { size, lines: balanceLines(title, size, TEXT_WIDTH) };
		}
	}

	return { size: 42, lines: clampLines(wrapText(title, 42, TEXT_WIDTH), 4) };
}

/** 우측의 은은한 등고선 그래픽 */
function contourSvg() {
	const cx = 960;
	const cy = 330;
	const paths: string[] = [];
	const rings = 11;
	const steps = 180;

	for (let i = 0; i < rings; i++) {
		const base = 120 + i * 34;
		const points: string[] = [];

		for (let s = 0; s <= steps; s++) {
			const t = (s / steps) * Math.PI * 2;
			const wobble =
				1 +
				0.07 * Math.sin(3 * t + i * 0.45) +
				0.045 * Math.sin(5 * t - i * 0.3 + 1.2) +
				0.025 * Math.sin(7 * t + i * 0.2);
			const r = base * wobble;
			const x = cx + r * Math.cos(t) * 0.92;
			const y = cy + r * Math.sin(t) * 1.02;
			points.push(`${s === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`);
		}

		const opacity = (0.42 - i * 0.032).toFixed(3);
		paths.push(
			`<path d="${points.join(" ")} Z" fill="none" stroke="${C.primary}" stroke-opacity="${opacity}" stroke-width="${i === 0 ? 2.2 : 1.6}"/>`,
		);
	}

	const defs =
		`<defs><radialGradient id="g" cx="0.8" cy="0.52" r="0.45"><stop offset="0" stop-color="${C.primary}" stop-opacity="0.22"/><stop offset="1" stop-color="${C.primary}" stop-opacity="0"/></radialGradient>` +
		`<linearGradient id="fade" x1="0" x2="1"><stop offset="0.45" stop-color="#fff" stop-opacity="0"/><stop offset="0.72" stop-color="#fff" stop-opacity="1"/></linearGradient>` +
		`<mask id="m"><rect width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" fill="url(#fade)"/></mask></defs>`;

	return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" viewBox="0 0 ${OG_IMAGE_WIDTH} ${OG_IMAGE_HEIGHT}">${defs}<rect width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" fill="url(#g)"/><g mask="url(#m)">${paths.join("")}</g></svg>`;
}

type Element = {
	type: string;
	props: Record<string, unknown> & { children?: Element[] | string };
};

function div(
	style: Record<string, unknown>,
	children?: Element[] | string,
): Element {
	return { type: "div", props: { style, children } };
}

function frame(
	content: Element[],
	options: { contentTop?: number; justify?: "center" | "flex-start" } = {},
): Element {
	const decoration = `data:image/svg+xml;base64,${Buffer.from(contourSvg()).toString("base64")}`;
	const titleHead = site.title.slice(0, site.title.lastIndexOf("."));
	const titleTail = site.title.slice(site.title.lastIndexOf(".") + 1);

	return {
		type: "div",
		props: {
			style: {
				width: OG_IMAGE_WIDTH,
				height: OG_IMAGE_HEIGHT,
				display: "flex",
				position: "relative",
				background: C.background,
				color: C.foreground,
				fontFamily: "Pretendard",
			},
			children: [
				{
					type: "img",
					props: {
						src: decoration,
						width: OG_IMAGE_WIDTH,
						height: OG_IMAGE_HEIGHT,
						style: { position: "absolute", top: 0, left: 0 },
					},
				},
				div(
					{
						position: "absolute",
						top: 60,
						left: PADDING_X,
						display: "flex",
						alignItems: "center",
						gap: 14,
					},
					[
						{
							type: "img",
							props: { src: logoPng, width: 36, height: 54 },
						},
						div(
							{
								display: "flex",
								fontSize: 34,
								fontWeight: 500,
								letterSpacing: -0.5,
							},
							[
								{ type: "span", props: { children: titleHead } },
								{
									type: "span",
									props: {
										style: { color: C.primary },
										children: `.${titleTail}`,
									},
								},
							],
						),
					],
				),
				div(
					{
						position: "absolute",
						left: PADDING_X,
						top: options.contentTop ?? 150,
						bottom: 56,
						width: TEXT_WIDTH,
						display: "flex",
						flexDirection: "column",
						justifyContent: options.justify ?? "center",
					},
					content,
				),
			],
		},
	};
}

export async function renderPostOgImage(post: OgPost) {
	const title = cleanOgText(post.title);
	const description = cleanOgText(post.description);
	const { size, lines } = layoutTitle(title);
	const descriptionLines = description
		? clampLines(wrapText(description, 27, 720, false), 2)
		: [];

	const content: Element[] = [];

	content.push(
		div({
			width: 64,
			height: 5,
			borderRadius: 3,
			background: C.primary,
			marginBottom: 26,
		}),
	);

	content.push(
		div(
			{
				display: "flex",
				flexDirection: "column",
				fontWeight: 700,
				fontSize: size,
				lineHeight: 1.26,
				letterSpacing: -1.2,
			},
			lines.map((line) => div({}, line)),
		),
	);

	if (descriptionLines.length > 0) {
		content.push(
			div(
				{
					display: "flex",
					flexDirection: "column",
					marginTop: 26,
					fontSize: 27,
					fontWeight: 400,
					lineHeight: 1.5,
					color: C.mutedForeground,
				},
				descriptionLines.map((line) => div({}, line)),
			),
		);
	}

	const root = frame(content, { contentTop: 168, justify: "flex-start" });

	const svg = await satori(root as never, {
		width: OG_IMAGE_WIDTH,
		height: OG_IMAGE_HEIGHT,
		fonts: getFonts(),
	});

	return new Resvg(svg).render().asPng();
}

/** 메인 페이지와 글 외 페이지에서 쓰는 기본 OG 이미지 */
export async function renderDefaultOgImage(input: {
	headlineLines: string[];
	description: string;
}) {
	const lines = input.headlineLines
		.map((line) => cleanOgText(line).replace(/[.]+$/, ""))
		.filter(Boolean);
	const description = cleanOgText(input.description);
	const descriptionLines = description
		? clampLines(wrapText(description, 27, 720, false), 2)
		: [];

	const content: Element[] = [
		div({
			width: 64,
			height: 5,
			borderRadius: 3,
			background: C.primary,
			marginBottom: 26,
		}),
		div(
			{
				display: "flex",
				flexDirection: "column",
				fontWeight: 700,
				fontSize: 64,
				lineHeight: 1.26,
				letterSpacing: -1.2,
			},
			lines.map((line) => div({}, line)),
		),
	];

	if (descriptionLines.length > 0) {
		content.push(
			div(
				{
					display: "flex",
					flexDirection: "column",
					marginTop: 26,
					fontSize: 27,
					fontWeight: 400,
					lineHeight: 1.5,
					color: C.mutedForeground,
				},
				descriptionLines.map((line) => div({}, line)),
			),
		);
	}

	// 로고 블록과의 간격을 글 OG보다 좁혀요.
	const svg = await satori(
		frame(content, { contentTop: 168, justify: "flex-start" }) as never,
		{
			width: OG_IMAGE_WIDTH,
			height: OG_IMAGE_HEIGHT,
			fonts: getFonts(),
		},
	);

	return new Resvg(svg).render().asPng();
}
