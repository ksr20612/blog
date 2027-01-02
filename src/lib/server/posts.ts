import grayMatter from "gray-matter";
import { Marked, type Token, type Tokens } from "marked";
import { createHighlighter, type Highlighter } from "shiki";
import { base } from "$app/paths";
import { HOME_SECTION_POST_LIMIT } from "$lib/home-sections";
import { toSearchText } from "$lib/search";
import { site } from "$lib/site";
import type {
	AdjacentPost,
	Post,
	PostMeta,
	SearchablePost,
	TocItem,
} from "$lib/types";
import { extractLeadCallout, extractNoteCallout } from "./markdown-notes";
import {
	normalizeMarkdownTableHeaders,
	renderMarkdownTable,
} from "./markdown-tables";

type Frontmatter = {
	title?: unknown;
	description?: unknown;
	date?: unknown;
	tags?: unknown;
	sections?: unknown;
	draft?: unknown;
};

const files = import.meta.glob("../../../content/posts/*.md", {
	query: "?raw",
	import: "default",
	eager: true,
}) as Record<string, string>;

const HIGHLIGHT_LANGS = [
	"typescript",
	"javascript",
	"svelte",
	"bash",
	"json",
	"css",
	"html",
	"markdown",
	"python",
	"dart",
	"go",
	"rust",
	"yaml",
	"tsx",
] as const;

const LANG_ALIASES: Record<string, (typeof HIGHLIGHT_LANGS)[number]> = {
	ts: "typescript",
	js: "javascript",
	mjs: "javascript",
	cjs: "javascript",
	md: "markdown",
	py: "python",
	yml: "yaml",
	sh: "bash",
	shell: "bash",
	zsh: "bash",
};

function resolveHighlightLang(lang: string | undefined) {
	if (!lang) {
		return "text";
	}

	const normalized = LANG_ALIASES[lang] ?? lang;

	if ((HIGHLIGHT_LANGS as readonly string[]).includes(normalized)) {
		return normalized;
	}

	return "text";
}

let highlighterPromise: Promise<Highlighter> | undefined;

function getHighlighter() {
	highlighterPromise ??= createHighlighter({
		themes: ["github-light", "github-dark"],
		langs: [...HIGHLIGHT_LANGS],
	});

	return highlighterPromise;
}

function slugFromPath(path: string) {
	const fileName = path.split("/").pop() ?? path;
	return fileName.replace(/\.md$/, "");
}

function asString(value: unknown) {
	return typeof value === "string" ? value : "";
}

function asDateString(value: unknown) {
	if (typeof value === "string") {
		return value.slice(0, 10);
	}

	if (value instanceof Date && !Number.isNaN(value.getTime())) {
		return value.toISOString().slice(0, 10);
	}

	return "";
}

function asStringArray(value: unknown) {
	if (!Array.isArray(value)) {
		return [];
	}

	return value.filter((item): item is string => typeof item === "string");
}

function parseMeta(
	path: string,
	raw: string,
): { meta: PostMeta; body: string } {
	if (typeof raw !== "string" || raw.trim() === "") {
		throw new Error(`Empty markdown at ${path}: ${typeof raw}`);
	}

	const { data, content } = grayMatter(raw) as {
		data: Frontmatter;
		content: string;
	};
	const title = asString(data.title);
	const date = asDateString(data.date);

	if (!title || !date) {
		throw new Error(
			`Invalid frontmatter in ${path}: title and date are required.`,
		);
	}

	return {
		meta: {
			slug: slugFromPath(path),
			title,
			description: asString(data.description),
			date,
			tags: asStringArray(data.tags),
			sections: asStringArray(data.sections),
			draft: data.draft === true,
		},
		body: content,
	};
}

const parsed = Object.entries(files).map(([path, raw]) => ({
	...parseMeta(path, raw),
	raw,
}));

export function getPostSource(slug: string) {
	return parsed.find(({ meta }) => meta.slug === slug && !meta.draft)?.raw;
}

function byDateDesc(a: { date: string }, b: { date: string }) {
	return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
}

export function getPosts(): PostMeta[] {
	return parsed
		.map(({ meta }) => meta)
		.filter((post) => !post.draft)
		.sort(byDateDesc);
}

export function getSearchablePosts(): SearchablePost[] {
	return parsed
		.filter(({ meta }) => !meta.draft)
		.map(({ meta, body }) => ({
			...meta,
			text: toSearchText(body),
		}))
		.sort(byDateDesc);
}

export function getSectionPosts(
	sectionId: string,
	options: {
		limit?: number;
		excludeSlugs?: readonly string[];
	} = {},
): PostMeta[] {
	const limit = options.limit ?? HOME_SECTION_POST_LIMIT;
	const excluded = new Set(options.excludeSlugs);

	return getPosts()
		.filter(
			(post) => post.sections.includes(sectionId) && !excluded.has(post.slug),
		)
		.slice(0, limit);
}

export function getAdjacentPosts(slug: string): {
	previous: AdjacentPost | null;
	next: AdjacentPost | null;
} {
	const posts = getPosts();
	const index = posts.findIndex((post) => post.slug === slug);

	if (index === -1) {
		return { previous: null, next: null };
	}

	const toAdjacent = (post: PostMeta | undefined): AdjacentPost | null =>
		post ? { slug: post.slug, title: post.title } : null;

	return {
		previous: toAdjacent(posts[index + 1]),
		next: toAdjacent(posts[index - 1]),
	};
}

export function getTags() {
	const counts = new Map<string, number>();

	for (const post of getPosts()) {
		for (const tag of post.tags) {
			counts.set(tag, (counts.get(tag) ?? 0) + 1);
		}
	}

	return [...counts.entries()]
		.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
		.map(([tag]) => tag);
}

function slugifyHeading(text: string) {
	const slug = text
		.trim()
		.toLowerCase()
		.replace(/[^\p{Letter}\p{Number}\p{Mark}\s-]/gu, "")
		.replace(/[\s_]+/g, "-")
		.replace(/-+/g, "-")
		.replace(/^-|-$/g, "");

	return slug || "section";
}

function uniqueHeadingId(counts: Map<string, number>, text: string) {
	const base = slugifyHeading(text);
	const used = counts.get(base) ?? 0;
	counts.set(base, used + 1);
	return used === 0 ? base : `${base}-${used}`;
}

function escapeHtml(value: string) {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
}

function resolveLocalUrl(href: string) {
	if (!href.startsWith("/") || href.startsWith("//")) {
		return href;
	}

	return `${base}${href}`;
}

function rewriteRootUrls(html: string) {
	return html.replace(
		/(\s(?:src|href)\s*=\s*["'])(\/(?!\/)[^"']*)/gi,
		(_match, attr: string, path: string) => `${attr}${resolveLocalUrl(path)}`,
	);
}

const siteHost = new URL(site.url).hostname;

const externalLinkIcon =
	'<span class="external-link-icon" aria-hidden="true">\u2060<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M5 11 11 5"/><path d="M6.5 5H11v4.5"/></svg></span>';

function safeHref(href: string) {
	try {
		return encodeURI(href);
	} catch {
		return null;
	}
}

function isUnsafeProtocol(href: string) {
	const protocol = href.trim().toLowerCase();
	return (
		protocol.startsWith("javascript:") ||
		protocol.startsWith("data:") ||
		protocol.startsWith("vbscript:")
	);
}

function externalDestination(
	href: string,
	forceBlank = false,
): { href: string; domain: string; newWindow: boolean } | null {
	const trimmed = href.trim();

	if (
		trimmed.startsWith("#") ||
		(trimmed.startsWith("/") && !trimmed.startsWith("//")) ||
		trimmed.startsWith("./") ||
		trimmed.startsWith("../")
	) {
		return null;
	}

	if (trimmed.toLowerCase().startsWith("mailto:")) {
		const email = trimmed.slice("mailto:".length).split("?")[0];
		return email ? { href: trimmed, domain: email, newWindow: false } : null;
	}

	const candidate = trimmed.startsWith("www.") ? `https://${trimmed}` : trimmed;

	try {
		const url = new URL(candidate, site.url);
		if (url.protocol !== "http:" && url.protocol !== "https:") {
			return null;
		}
		if (url.hostname === siteHost) {
			if (!forceBlank) {
				return null;
			}

			return {
				href: url.href,
				domain: url.hostname.replace(/^www\./, ""),
				newWindow: true,
			};
		}

		return {
			href: url.href,
			domain: url.hostname.replace(/^www\./, ""),
			newWindow: true,
		};
	} catch {
		return null;
	}
}

const imageWidthPattern = /^\s*\{([1-9]\d{0,3})\}/;
const blankTargetPattern = /^\s*\{_blank\}/;

type HintedLink = Tokens.Link & { blank?: boolean };

function takeImageWidth(tokens: Token[], index: number) {
	const next = tokens[index + 1];
	if (next?.type !== "text") {
		return undefined;
	}

	const match = next.text.match(imageWidthPattern);
	if (!match) {
		return undefined;
	}

	const rest = next.text.slice(match[0].length);
	if (rest.length > 0) {
		next.text = rest;
		next.raw = rest;
	} else {
		tokens.splice(index + 1, 1);
	}

	return Number(match[1]);
}

function markerText(token: Token) {
	if (token.type === "text" || token.type === "escape") {
		return token.text;
	}

	return null;
}

function takeBlankTarget(tokens: Token[], index: number) {
	let combined = "";
	let consumed = 0;

	for (let cursor = index + 1; cursor < tokens.length; cursor += 1) {
		const token = tokens[cursor];
		if (!token) {
			break;
		}

		const part = markerText(token);
		if (part === null) {
			break;
		}

		combined += part;
		consumed += 1;

		const match = combined.match(blankTargetPattern);
		if (match) {
			const rest = combined.slice(match[0].length);
			tokens.splice(index + 1, consumed);
			if (rest.length > 0) {
				tokens.splice(index + 1, 0, {
					type: "text",
					raw: rest,
					text: rest,
				});
			}
			return true;
		}

		if (
			combined.length > blankTargetPattern.source.length ||
			!/^\s*\{_?b?l?a?n?k?\}?$/.test(combined)
		) {
			break;
		}
	}

	return false;
}

function isBlockquoteToken(token: Token): token is Tokens.Blockquote {
	return token.type === "blockquote";
}

function markOpeningLead(tokens: Token[], leads: WeakSet<Tokens.Blockquote>) {
	const first = tokens.find((token) => token.type !== "space");
	if (!first || !isBlockquoteToken(first) || extractNoteCallout(first.tokens)) {
		return;
	}

	leads.add(first);
}

function applyTokenHints(tokens: Token[]) {
	for (let index = 0; index < tokens.length; index += 1) {
		const token = tokens[index];
		if (!token) {
			continue;
		}

		if (token.type === "image") {
			const width = takeImageWidth(tokens, index);
			if (width) {
				(token as Tokens.Image & { width?: number }).width = width;
			}
		}

		if (token.type === "link" && takeBlankTarget(tokens, index)) {
			(token as HintedLink).blank = true;
		}

		if ("tokens" in token && Array.isArray(token.tokens)) {
			applyTokenHints(token.tokens);
		}

		if (token.type === "list") {
			for (const item of (token as Tokens.List).items) {
				applyTokenHints(item.tokens);
			}
		}

		if (token.type === "table") {
			const table = token as Tokens.Table;
			for (const cell of table.header) {
				applyTokenHints(cell.tokens);
			}
			for (const row of table.rows) {
				for (const cell of row) {
					applyTokenHints(cell.tokens);
				}
			}
		}
	}
}

async function renderMarkdown(markdown: string): Promise<{
	html: string;
	toc: TocItem[];
}> {
	const highlighter = await getHighlighter();
	const toc: TocItem[] = [];
	const usedIds = new Map<string, number>();
	const leadBlockquotes = new WeakSet<Tokens.Blockquote>();
	const marked = new Marked({
		gfm: true,
		hooks: {
			processAllTokens(tokens) {
				applyTokenHints(tokens);
				markOpeningLead(tokens, leadBlockquotes);
				return tokens;
			},
		},
		renderer: {
			code({ text, lang }) {
				return highlighter.codeToHtml(text, {
					lang: resolveHighlightLang(lang),
					themes: {
						light: "github-light",
						dark: "github-dark",
					},
					defaultColor: false,
				});
			},
			heading({ text, depth }) {
				const id = uniqueHeadingId(usedIds, text);
				const level = depth < 2 ? 2 : Math.min(depth, 6);

				if (level === 2 || level === 3) {
					toc.push({ id, text, depth: level });
				}

				const tabindex = level === 2 || level === 3 ? ' tabindex="-1"' : "";
				return `<h${level} id="${escapeHtml(id)}"${tabindex}>${escapeHtml(text)}</h${level}>\n`;
			},
			link(
				this: { parser: { parseInline: (tokens: Token[]) => string } },
				token: HintedLink,
			) {
				const { href, title, tokens } = token;
				const label = this.parser.parseInline(tokens);
				if (isUnsafeProtocol(href)) {
					return label;
				}

				const encoded = safeHref(href);
				if (!encoded) {
					return label;
				}

				const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
				const external = externalDestination(href, token.blank === true);

				if (!external) {
					return `<a href="${escapeHtml(resolveLocalUrl(encoded))}"${titleAttr}>${label}</a>`;
				}

				const domain = escapeHtml(external.domain);
				const externalHref = safeHref(external.href) ?? encoded;
				const visibleLabel = external.newWindow
					? `<span class="external-link-text">${label}</span>${externalLinkIcon}`
					: label;

				return `<a href="${escapeHtml(externalHref)}" class="external-link" target="_blank" rel="noopener noreferrer"${titleAttr}>${visibleLabel}<span class="external-link-domain" aria-hidden="true">${domain}</span><span class="sr-only"> (${domain}, 새 창)</span></a>`;
			},
			html({ text }) {
				return rewriteRootUrls(text);
			},
			image(token) {
				const { href, title, text } = token;
				const width = (token as Tokens.Image & { width?: number }).width;
				const src = resolveLocalUrl(href);
				const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
				const sizeAttr = width
					? ` style="width: ${width}px; max-width: 100%; height: auto"`
					: "";

				const widthAttr = width ? ` width="${width}"` : "";

				return `<img src="${escapeHtml(src)}" alt="${escapeHtml(text)}" loading="lazy" decoding="async"${titleAttr}${widthAttr}${sizeAttr}>`;
			},
			paragraph(
				this: { parser: { parseInline: (tokens: Token[]) => string } },
				{ tokens },
			) {
				const content = tokens.filter(
					(token) =>
						token.type !== "space" &&
						!(token.type === "text" && token.text.trim() === ""),
				);

				// 한장짜리 이미지
				if (content.length === 1 && content[0]?.type === "image") {
					const image = content[0] as Tokens.Image;
					const caption = image.text.trim();
					if (caption) {
						const img = this.parser.parseInline([image]);
						return `<figure class="markdown-figure not-prose"><div class="markdown-figure-media"><div class="markdown-figure-row" style="--figure-cols: 1" data-cols="1"><div class="markdown-figure-label">${escapeHtml(caption)}</div><div class="markdown-figure-item">${img}</div></div></div></figure>\n`;
					}
				}

				return `<p>${this.parser.parseInline(tokens)}</p>\n`;
			},
			table: renderMarkdownTable,
			blockquote(
				this: {
					parser: {
						parse: (tokens: Token[]) => string;
						parseInline: (tokens: Token[]) => string;
					};
				},
				token: Tokens.Blockquote,
			) {
				const note = extractNoteCallout(token.tokens);
				if (note) {
					const title =
						note.title.length > 0
							? this.parser.parseInline(note.title)
							: "참고";
					const body = this.parser.parse(note.body);

					return `<aside class="markdown-note"><p class="markdown-note-title">${title}</p>\n${body}</aside>\n`;
				}

				const lead = extractLeadCallout(token.tokens);
				if (lead) {
					const body = this.parser.parse(lead);
					return `<div class="markdown-lead">\n${body}</div>\n`;
				}

				const body = this.parser.parse(token.tokens);
				if (leadBlockquotes.has(token)) {
					return `<div class="markdown-lead">\n${body}</div>\n`;
				}

				return `<blockquote>\n${body}</blockquote>\n`;
			},
		},
	});

	const html = await marked.parse(normalizeMarkdownTableHeaders(markdown));
	return { html, toc };
}

export async function getPost(slug: string): Promise<Post | undefined> {
	const match = parsed.find(({ meta }) => meta.slug === slug && !meta.draft);

	if (!match) {
		return undefined;
	}

	const { html, toc } = await renderMarkdown(match.body);

	return {
		...match.meta,
		html,
		toc,
	};
}
