<script lang="ts">
	import { resolve } from "$app/paths";
	import BackToTop from "$lib/components/back-to-top.svelte";
	import CopyPageUrl from "$lib/components/copy-page-url.svelte";
	import TocMenu from "$lib/components/toc-menu.svelte";
	import { Badge } from "$lib/components/ui/badge/index.js";
	import MarkdownBody from "$lib/components/markdown-body.svelte";
	import PostPager from "$lib/components/post-pager.svelte";
	import RiListUnordered from "remixicon-svelte/icons/list-unordered";
	import PostToc from "$lib/components/post-toc.svelte";
	import RelatedPosts from "$lib/components/related-posts.svelte";
	import { Separator } from "$lib/components/ui/separator/index.js";
	import { formatDate } from "$lib/format";

	let { data } = $props();
	let post = $derived(data.post);
</script>

{#snippet postListLink()}
	<div class="flex justify-center">
		<a
			href={resolve("/posts")}
			class="bg-background text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-1 rounded-[calc(var(--radius)*0.8)] border border-border px-2.5 py-1.5 text-xs leading-none transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			<RiListUnordered class="size-3.5 shrink-0" aria-hidden="true" />
			글 목록
		</a>
	</div>
{/snippet}

<div class="mx-auto max-w-4xl px-4 py-12">
	<div class="relative">
		<article class="flex flex-col gap-6">
			<header class="flex flex-col gap-4">
				<p class="text-muted-foreground text-sm">
					<a href={resolve("/posts")} class="hover:text-foreground underline-offset-2 underline">Posts</a>
					<span aria-hidden="true">/</span>
					<time datetime={post.date}>{formatDate(post.date)}</time>
				</p>
				<h1 id="post-heading" tabindex="-1" class="font-serif text-2xl font-semibold tracking-normal sm:text-3xl">
					{post.title}
				</h1>
				{#if post.description}
					<p class="font-serif text-muted-foreground text-base leading-7">{post.description}</p>
				{/if}
				{#if post.tags.length > 0}
					<div class="flex flex-wrap gap-1.5">
						{#each post.tags as tag (tag)}
							<Badge variant="secondary">{tag}</Badge>
						{/each}
					</div>
				{/if}
			</header>

			<Separator />

			{#if post.toc.length > 0}
				<div class="toc:hidden">
					<PostToc items={post.toc} variant="disclosure" />
				</div>
			{/if}

			<MarkdownBody html={post.html} headingLinks />
		</article>

		<div class="mt-10 flex flex-col gap-6">
			<Separator />
			{#if data.relatedPosts.length >= 2}
				<RelatedPosts posts={data.relatedPosts} />
			{/if}
			{#if data.relatedPosts.length >= 2 && (data.previous || data.next)}
				<Separator />
			{/if}
			{#if data.previous || data.next}
				<PostPager previous={data.previous} next={data.next} />
			{/if}
			{@render postListLink()}
		</div>

		{#if post.toc.length > 0}
			<aside class="absolute top-0 left-full ml-8 hidden h-full w-52 toc:block">
				<div class="sticky top-16 max-h-[calc(100vh-5rem)] overflow-y-auto">
					{#key post.slug}
						<PostToc items={post.toc} />
					{/key}
				</div>
			</aside>
		{/if}
	</div>
</div>

<BackToTop targetId="post-heading">
	<TocMenu items={post.toc} />
	<CopyPageUrl />
</BackToTop>
