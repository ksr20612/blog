<script lang="ts">
	import { fly, type TransitionConfig } from "svelte/transition";
	import RiFileTextLine from "remixicon-svelte/icons/file-text-line";
	import * as Empty from "$lib/components/ui/empty/index.js";
	import type { PostMeta } from "$lib/types";
	import PostCard from "./post-card.svelte";

	let {
		posts,
		headingLevel = 3,
	}: {
		posts: PostMeta[];
		headingLevel?: 2 | 3;
	} = $props();

	let featuredPost = $derived(posts[0]);
	let remainingPosts = $derived(posts.slice(1));

	function cardEnter(node: Element): TransitionConfig {
		return fly(node, { y: 12, duration: 220 });
	}
</script>

{#if posts.length === 0 || !featuredPost}
	<Empty.Root class="border">
		<Empty.Header>
			<Empty.Media variant="icon">
				<RiFileTextLine />
			</Empty.Media>
			<Empty.Title>글이 없습니다.</Empty.Title>
			<Empty.Description>공개된 글이 아직 없어요.</Empty.Description>
		</Empty.Header>
	</Empty.Root>
{:else}
	<div class="flex flex-col gap-4">
		<div in:cardEnter>
			<PostCard post={featuredPost} {headingLevel} featured />
		</div>
		{#if remainingPosts.length > 0}
			<ul class="grid gap-4 sm:grid-cols-2">
				{#each remainingPosts as post (post.slug)}
					<li in:cardEnter>
						<PostCard {post} {headingLevel} />
					</li>
				{/each}
			</ul>
		{/if}
	</div>
{/if}
