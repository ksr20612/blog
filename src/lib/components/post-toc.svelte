<script lang="ts">
	import type { Attachment } from "svelte/attachments";
	import type { TocItem } from "$lib/types";
	import {
		isModifiedClick,
		scrollToTocHeading,
		stopTocHeadingScroll,
	} from "$lib/toc-heading-scroll";
	import { cn } from "$lib/utils";

	let {
		items,
		variant = "nav",
	}: {
		items: TocItem[];
		variant?: "nav" | "disclosure";
	} = $props();

	/** sticky header(h-12) + 여유 — layout.css scroll-margin-top과 맞춤 */
	const TOP_OFFSET_PX = 72;
	/** 클릭 후 헤딩이 기준선 바로 아래에 있어도 active로 본다 */
	const READING_SLOP_PX = 2;
	/** 하단 이 거리 안이면 마지막 섹션을 active로 본다 */
	const BOTTOM_THRESHOLD_PX = 96;

	let activeId = $state<string | null>(null);
	let markerTop = $state(0);
	let markerHeight = $state(0);
	let markerReady = $state(false);
	let pinnedId: string | null = null;
	let syncActive: (() => void) | null = null;

	const trackActive: Attachment = (nav) => {
		let frame = 0;

		function updateActive() {
			const list = nav.querySelector("ul");
			if (!list) {
				return;
			}

			const listTop = list.getBoundingClientRect().top;
			const nodes = items.flatMap((item) => {
				const heading = document.getElementById(item.id);
				const link = nav.querySelector<HTMLElement>(`[data-toc-id="${CSS.escape(item.id)}"]`);
				if (!heading || !link) {
					return [];
				}

				const linkRect = link.getBoundingClientRect();

				return [
					{
						id: item.id,
						headingTop: heading.getBoundingClientRect().top + window.scrollY,
						linkTop: linkRect.top - listTop,
						linkHeight: linkRect.height,
					},
				];
			});

			if (nodes.length === 0) {
				return;
			}

			const pinnedIndex = pinnedId ? nodes.findIndex((node) => node.id === pinnedId) : -1;
			let index = 0;

			if (pinnedIndex >= 0) {
				index = pinnedIndex;
			} else {
				const atBottom =
					window.scrollY + window.innerHeight >=
					document.documentElement.scrollHeight - BOTTOM_THRESHOLD_PX;
				const reading = window.scrollY + TOP_OFFSET_PX + READING_SLOP_PX;

				for (let i = 0; i < nodes.length; i += 1) {
					if (nodes[i].headingTop <= reading) {
						index = i;
					}
				}

				if (atBottom) {
					index = nodes.length - 1;
				}
			}

			const current = nodes[index];
			markerTop = current.linkTop;
			markerHeight = current.linkHeight;
			activeId = current.id;
		}

		function onScroll() {
			if (frame) {
				return;
			}

			frame = requestAnimationFrame(() => {
				frame = 0;
				updateActive();
			});
		}

		syncActive = updateActive;
		window.addEventListener("scroll", onScroll, { passive: true });
		window.addEventListener("resize", onScroll, { passive: true });
		updateActive();
		requestAnimationFrame(() => {
			markerReady = true;
			updateActive();
		});

		return () => {
			window.removeEventListener("scroll", onScroll);
			window.removeEventListener("resize", onScroll);
			if (syncActive === updateActive) {
				syncActive = null;
			}
			stopTocHeadingScroll();
			if (frame) {
				cancelAnimationFrame(frame);
			}
		};
	};

	function scrollToHeading(event: MouseEvent, id: string) {
		scrollToTocHeading(event, id, {
			onStart: () => {
				pinnedId = id;
				syncActive?.();
			},
			onSettled: () => {
				pinnedId = null;
				syncActive?.();
			},
		});
	}

	function onDisclosureClick(event: MouseEvent, id: string) {
		if (isModifiedClick(event)) {
			return;
		}

		event.preventDefault();
		const details =
			event.currentTarget instanceof Element
				? event.currentTarget.closest("details")
				: null;
		if (details) {
			details.open = false;
		}

		requestAnimationFrame(() => {
			scrollToHeading(event, id);
		});
	}
</script>

{#if items.length > 0 && variant === "disclosure"}
	<details class="border-border bg-card rounded-lg border px-3 py-2">
		<summary class="cursor-pointer text-sm font-medium">목차</summary>
		<nav aria-label="목차" class="mt-2">
			<ul class="flex flex-col">
				{#each items as item (item.id)}
					<li>
						<a
							href="#{item.id}"
							onclick={(event) => onDisclosureClick(event, item.id)}
							class={cn(
								"text-muted-foreground hover:text-foreground block py-1 text-sm leading-5",
								item.depth === 3 && "pl-4",
							)}
						>
							{item.text}
						</a>
					</li>
				{/each}
			</ul>
		</nav>
	</details>
{:else if items.length > 0}
	<nav aria-label="목차" {@attach trackActive}>
		<p class="text-muted-foreground mb-2 text-xs font-medium">목차</p>
		<ul class="border-border relative flex flex-col border-l">
			{#if markerHeight > 0}
				<span
					class={cn(
						"bg-primary pointer-events-none absolute top-0 -left-px w-px",
						markerReady &&
							"transition-[height,transform] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
					)}
					style:height="{markerHeight}px"
					style:transform="translateY({markerTop}px)"
					aria-hidden="true"
				></span>
			{/if}
			{#each items as item (item.id)}
				<li>
					<a
						href="#{item.id}"
						data-toc-id={item.id}
						aria-current={activeId === item.id ? "location" : undefined}
						onclick={(event) => scrollToHeading(event, item.id)}
						class={cn(
							"block py-1 text-sm leading-5 transition-colors",
							item.depth === 3 ? "pl-6" : "pl-3",
							activeId === item.id
								? "text-foreground font-medium"
								: "text-muted-foreground hover:text-foreground",
						)}
					>
						{item.text}
					</a>
				</li>
			{/each}
		</ul>
	</nav>
{/if}
