<script lang="ts">
	import { base, resolve } from "$app/paths";
	import { Badge } from "$lib/components/ui/badge/index.js";
	import * as Card from "$lib/components/ui/card/index.js";
	import { formatDate } from "$lib/format";
	import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH, postOgImagePath } from "$lib/og";
	import type { SearchSnippet } from "$lib/search";
	import type { PostMeta } from "$lib/types";
	import { cn } from "$lib/utils.js";

	let {
		post,
		snippet = null,
		headingLevel = 3,
		featured = false,
	}: {
		post: PostMeta;
		snippet?: SearchSnippet | null;
		headingLevel?: 2 | 3;
		featured?: boolean;
	} = $props();

	let ogSrc = $derived(`${base}${postOgImagePath(post.slug)}`);
</script>

{#snippet cardBody()}
	<Card.Header class="gap-2.5">
		<time datetime={post.date} class="text-muted-foreground text-xs">{formatDate(post.date)}</time>
		<Card.Title
			class={cn(
				"text-foreground font-semibold leading-relaxed",
				featured && "text-lg sm:text-xl",
			)}
		>
			<svelte:element this={`h${headingLevel}`}>
				<a
					href={resolve("/posts/[slug]", { slug: post.slug })}
					class="outline-none after:absolute after:inset-0"
				>
					{post.title}
				</a>
			</svelte:element>
		</Card.Title>
		<Card.Description class="text-foreground/75 leading-relaxed">{post.description}</Card.Description>
		{#if snippet}
			<p class="text-muted-foreground line-clamp-2 text-sm leading-relaxed">
				{snippet.before}<mark class="bg-selection text-foreground rounded-sm">{snippet.match}</mark>{snippet.after}
			</p>
		{/if}
	</Card.Header>
	{#if post.tags.length > 0}
		<Card.Content>
			<div class="flex flex-wrap gap-1.5">
				{#each post.tags as tag (tag)}
					<Badge variant="secondary">{tag}</Badge>
				{/each}
			</div>
		</Card.Content>
	{/if}
{/snippet}

<Card.Root
	class={cn(
		"relative h-full text-base ring-[#efeeeb] transition-all hover:ring-foreground/20 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
		featured && "group py-0",
	)}
>
	{#if featured}
		<div class="flex flex-col sm:flex-row sm:items-stretch">
			<div
				class="relative aspect-[1200/630] overflow-hidden bg-muted sm:w-[calc((100%-1rem)/2)] sm:shrink-0 sm:self-stretch"
			>
				<img
					src={ogSrc}
					alt=""
					width={OG_IMAGE_WIDTH}
					height={OG_IMAGE_HEIGHT}
					decoding="async"
					fetchpriority="high"
					class="size-full object-cover transition-transform group-hover:scale-105 group-active:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-active:scale-100 sm:absolute sm:inset-0"
				/>
			</div>
			<div class="flex min-w-0 flex-1 flex-col gap-(--card-spacing) py-(--card-spacing) sm:justify-center">
				{@render cardBody()}
			</div>
		</div>
	{:else}
		<Card.Header class="gap-2.5">
			<time datetime={post.date} class="text-muted-foreground text-xs">{formatDate(post.date)}</time>
			<Card.Title class="text-foreground font-semibold leading-relaxed">
				<svelte:element this={`h${headingLevel}`}>
					<a
						href={resolve("/posts/[slug]", { slug: post.slug })}
						class="outline-none after:absolute after:inset-0"
					>
						{post.title}
					</a>
				</svelte:element>
			</Card.Title>
			<Card.Description class="text-foreground/75 leading-relaxed">{post.description}</Card.Description>
			{#if snippet}
				<p class="text-muted-foreground line-clamp-2 text-sm leading-relaxed">
					{snippet.before}<mark class="bg-selection text-foreground rounded-sm">{snippet.match}</mark>{snippet.after}
				</p>
			{/if}
		</Card.Header>
		{#if post.tags.length > 0}
			<Card.Content>
				<div class="flex flex-wrap gap-1.5">
					{#each post.tags as tag (tag)}
						<Badge variant="secondary">{tag}</Badge>
					{/each}
				</div>
			</Card.Content>
		{/if}
	{/if}
</Card.Root>
