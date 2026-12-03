<script lang="ts">
	import { resolve } from "$app/paths";
	import RiArrowRightSLine from "remixicon-svelte/icons/arrow-right-s-line";
	import type { PostMeta } from "$lib/types";

	let { posts }: { posts: PostMeta[] } = $props();
</script>

<ul class="flex flex-col divide-y">
	{#each posts as post (post.slug)}
		<li>
			<a
				href={resolve("/posts/[slug]", { slug: post.slug })}
				class="group flex items-center gap-4 rounded-sm py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
			>
				<time
					datetime={post.date}
					class="w-[10ch] shrink-0 text-xs whitespace-nowrap tabular-nums text-muted-foreground"
				>
					{post.date}
				</time>
				<span
					class="min-w-0 text-sm font-medium transition-colors group-hover:text-primary group-focus-visible:text-primary"
				>
					{post.title}
				</span>
				<RiArrowRightSLine
					class="ml-auto size-4 shrink-0 text-muted-foreground/40 transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-primary group-focus-visible:translate-x-0.5 group-focus-visible:text-primary motion-reduce:transition-none"
					aria-hidden="true"
				/>
			</a>
		</li>
	{/each}
</ul>
