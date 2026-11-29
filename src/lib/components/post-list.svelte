<script lang="ts">
	import { replaceState } from "$app/navigation";
	import { page } from "$app/state";
	import type { Attachment } from "svelte/attachments";
	import type { Snippet } from "svelte";
	import { onDestroy, onMount, tick } from "svelte";
	import { fly, type TransitionConfig } from "svelte/transition";
	import RiCloseLine from "remixicon-svelte/icons/close-line";
	import RiFileTextLine from "remixicon-svelte/icons/file-text-line";
	import RiSearchLine from "remixicon-svelte/icons/search-line";
	import { badgeVariants } from "$lib/components/ui/badge/index.js";
	import * as Empty from "$lib/components/ui/empty/index.js";
	import * as InputGroup from "$lib/components/ui/input-group/index.js";
	import { bodySnippet, postMatchesQuery, type SearchableListPost } from "$lib/search";
	import { cn } from "$lib/utils.js";
	import PostCard from "./post-card.svelte";

	let {
		posts,
		tags = [],
		heading,
		searchable = false,
		cardHeadingLevel = 3,
	}: {
		posts: SearchableListPost[];
		tags?: string[];
		heading?: Snippet;
		searchable?: boolean;
		cardHeadingLevel?: 2 | 3;
	} = $props();

	const uid = $props.id();
	const hintId = `${uid}-tag-filter-hint`;
	const resultsId = `${uid}-post-results`;
	const searchId = `${uid}-search`;

	let query = $state("");
	let committedQuery = $state("");
	let selectedTag = $state<string | null>(null);
	let searchOpen = $state(false);
	let searchInput = $state<HTMLInputElement | null>(null);
	let searchRoot = $state<HTMLElement | null>(null);
	let stuck = $state(false);
	let canScrollLeft = $state(false);
	let canScrollRight = $state(false);
	let activeTag = $state<string | null>(null);
	let toolbarTag = $derived.by(() => {
		if (activeTag && tags.includes(activeTag)) {
			return activeTag;
		}

		if (selectedTag && tags.includes(selectedTag)) {
			return selectedTag;
		}

		return tags[0] ?? null;
	});
	let filterAnnounced = $state(false);
	let allowIntro = true;
	let normalizedQuery = $derived(query.trim());
	let hasFilter = $derived(Boolean(normalizedQuery || selectedTag));
	let visibleItems = $derived.by(() =>
		posts.flatMap((post) => {
			if (selectedTag && !post.tags.includes(selectedTag)) {
				return [];
			}

			if (!postMatchesQuery(post, query)) {
				return [];
			}

			return [{ post, snippet: bodySnippet(post, query) }];
		}),
	);
	let filterStatus = $derived.by(() => {
		const count = `글 ${visibleItems.length}개`;

		if (normalizedQuery && selectedTag) {
			return `${selectedTag} 태그와 ${normalizedQuery} 검색. ${count}`;
		}

		if (selectedTag) {
			return `${selectedTag} 태그로 필터링됨. ${count}`;
		}

		if (normalizedQuery) {
			return `${normalizedQuery} 검색. ${count}`;
		}

		return `필터 해제됨. ${count}`;
	});

	function cardEnter(node: Element): TransitionConfig {
		if (!allowIntro) {
			return { duration: 0 };
		}

		return fly(node, { y: 12, duration: 220 });
	}

	function settleResults() {
		allowIntro = false;
	}

	onMount(() => {
		if (!searchable) {
			return;
		}

		const params = page.url.searchParams;
		const nextQuery = params.get("q") ?? "";
		const nextTag = params.get("tag");
		query = nextQuery;
		committedQuery = nextQuery.trim();
		searchOpen = committedQuery.length > 0;
		selectedTag = nextTag && tags.includes(nextTag) ? nextTag : null;

		if (query.trim() || selectedTag) {
			filterAnnounced = true;
		}
	});

	function syncFilterUrl(nextQuery: string, nextTag: string | null) {
		const url = new URL(page.url);
		const trimmed = nextQuery.trim();

		if (trimmed) {
			url.searchParams.set("q", trimmed);
		} else {
			url.searchParams.delete("q");
		}

		if (nextTag) {
			url.searchParams.set("tag", nextTag);
		} else {
			url.searchParams.delete("tag");
		}

		if (url.search === page.url.search) {
			return;
		}

		replaceState(url, page.state);
	}

	function onQueryInput(event: Event) {
		const target = event.currentTarget;
		if (!(target instanceof HTMLInputElement)) {
			return;
		}

		settleResults();
		query = target.value;
		filterAnnounced = true;
		scheduleCommit();
	}

	function commitSearch() {
		clearTimeout(commitTimer);
		committedQuery = query.trim();
		filterAnnounced = true;
		syncFilterUrl(committedQuery, selectedTag);
	}

	function onQueryKeydown(event: KeyboardEvent) {
		if (event.key !== "Enter" || event.isComposing) {
			return;
		}

		event.preventDefault();
		commitSearch();
	}

	const SEARCH_COMMIT_MS = 300;
	let commitTimer: ReturnType<typeof setTimeout> | undefined;
	let openingSearch = false;

	onDestroy(() => {
		clearTimeout(commitTimer);
	});

	function scheduleCommit() {
		clearTimeout(commitTimer);
		commitTimer = setTimeout(() => {
			commitSearch();
		}, SEARCH_COMMIT_MS);
	}

	async function openSearch(event: PointerEvent) {
		if (searchOpen || window.matchMedia("(min-width: 640px)").matches) {
			return;
		}

		event.preventDefault();
		
		openingSearch = true;
		searchOpen = true;
		await tick();
		searchInput?.focus();
		requestAnimationFrame(() => {
			openingSearch = false;
		});
	}

	function onSearchFocusOut(event: FocusEvent) {
		if (openingSearch) {
			return;
		}

		const next = event.relatedTarget;
		if (next instanceof Node && searchRoot?.contains(next)) {
			return;
		}

		if (document.activeElement === searchInput) {
			return;
		}

		if (!query.trim()) {
			searchOpen = false;
		}
	}

	function clearQuery() {
		settleResults();
		query = "";
		committedQuery = "";
		filterAnnounced = true;
		syncFilterUrl("", selectedTag);
		searchInput?.focus();
	}

	const observeStuck: Attachment = (element) => {
		const headerHeight = document.querySelector("header")?.getBoundingClientRect().height ?? 49;
		// 경계의 1px는 intersecting으로 잡힘
		const offset = Math.ceil(headerHeight) + 1;
		const observer = new IntersectionObserver(
			([entry]) => {
				stuck = !entry.isIntersecting;
			},
			{ rootMargin: `-${offset}px 0px 0px 0px`, threshold: 0 },
		);

		observer.observe(element);

		return () => observer.disconnect();
	};

	const observeTagOverflow: Attachment = (element) => {
		const scroller = element as HTMLElement;
		const update = () => {
			canScrollLeft = scroller.scrollLeft > 1;
			canScrollRight = scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1;
		};

		const resizeObserver = new ResizeObserver(update);
		resizeObserver.observe(scroller);
		scroller.addEventListener("scroll", update, { passive: true });

		return () => {
			resizeObserver.disconnect();
			scroller.removeEventListener("scroll", update);
		};
	};

	const TAG_DRAG_THRESHOLD_PX = 6;
	const TAG_DRAG_IDLE_MS = 80;
	const TAG_INERTIA_MIN_SPEED = 0.04;
	const TAG_INERTIA_TIME_CONSTANT = 180;
	const TAG_CLICK_SUPPRESS_MS = 80;
	let ignoreTagClickUntil = 0;

	const enableTagDragScroll: Attachment = (element) => {
		const scroller = element as HTMLElement;
		let pointerId: number | null = null;
		let originX = 0;
		let originScroll = 0;
		let dragging = false;
		let lastX = 0;
		let lastTime = 0;
		let velocity = 0;
		let inertiaFrame = 0;
		let cursorLocked = false;
		let clickBlocker: ((event: MouseEvent) => void) | null = null;
		let clickTimer: ReturnType<typeof setTimeout> | undefined;

		const stopInertia = () => {
			cancelAnimationFrame(inertiaFrame);
		};

		const setGrabbingCursor = (active: boolean) => {
			if (cursorLocked === active) {
				return;
			}

			cursorLocked = active;
			document.body.style.cursor = active ? "grabbing" : "";
		};

		const clearClickBlocker = () => {
			clearTimeout(clickTimer);

			if (!clickBlocker) {
				return;
			}

			scroller.removeEventListener("click", clickBlocker, true);
			clickBlocker = null;
		};

		const unlistenPointer = () => {
			window.removeEventListener("pointermove", onPointerMove);
			window.removeEventListener("pointerup", onPointerUp);
			window.removeEventListener("pointercancel", onPointerUp);
		};

		const finishPointer = () => {
			unlistenPointer();
			dragging = false;
			pointerId = null;
			delete scroller.dataset.dragging;
			setGrabbingCursor(false);
		};

		const startInertia = (speed: number) => {
			if (Math.abs(speed) < TAG_INERTIA_MIN_SPEED) {
				return;
			}

			let current = speed;
			let previous = performance.now();

			const step = (now: number) => {
				const elapsed = Math.min(now - previous, 32);
				previous = now;
				const maxScroll = Math.max(scroller.scrollWidth - scroller.clientWidth, 0);
				const next = scroller.scrollLeft + current * elapsed;

				if (next <= 0 || next >= maxScroll) {
					scroller.scrollLeft = Math.min(Math.max(next, 0), maxScroll);
					return;
				}

				scroller.scrollLeft = next;
				current *= Math.exp(-elapsed / TAG_INERTIA_TIME_CONSTANT);

				if (Math.abs(current) < 0.02) {
					return;
				}

				inertiaFrame = requestAnimationFrame(step);
			};

			inertiaFrame = requestAnimationFrame(step);
		};

		function onPointerMove(event: PointerEvent) {
			if (event.pointerId !== pointerId) {
				return;
			}

			const dx = event.clientX - originX;

			if (!dragging) {
				if (Math.abs(dx) < TAG_DRAG_THRESHOLD_PX) {
					return;
				}

				dragging = true;
				scroller.dataset.dragging = "";
				setGrabbingCursor(true);
			}

			event.preventDefault();

			const elapsed = event.timeStamp - lastTime;
			if (elapsed > 0) {
				const instant = (event.clientX - lastX) / elapsed;
				velocity = velocity * 0.5 + instant * 0.5;
			}

			lastX = event.clientX;
			lastTime = event.timeStamp;
			scroller.scrollLeft = originScroll - dx;
		}

		function onPointerUp(event: PointerEvent) {
			if (pointerId === null || event.pointerId !== pointerId) {
				return;
			}

			const wasDragging = dragging;
			const idle = event.timeStamp - lastTime;
			const releaseSpeed = idle > TAG_DRAG_IDLE_MS ? 0 : -velocity;

			finishPointer();

			if (!wasDragging) {
				return;
			}

			ignoreTagClickUntil = performance.now() + TAG_CLICK_SUPPRESS_MS;

			const blockClick = (clickEvent: MouseEvent) => {
				clickEvent.preventDefault();
				clickEvent.stopPropagation();
				clickBlocker = null;
			};

			clickBlocker = blockClick;
			scroller.addEventListener("click", blockClick, { capture: true, once: true });
			clickTimer = setTimeout(() => {
				if (clickBlocker === blockClick) {
					scroller.removeEventListener("click", blockClick, true);
					clickBlocker = null;
				}
			}, TAG_CLICK_SUPPRESS_MS);

			startInertia(releaseSpeed);
		}

		function onPointerDown(event: PointerEvent) {
			if (event.pointerType !== "mouse" || event.button !== 0) {
				return;
			}

			stopInertia();
			clearClickBlocker();
			unlistenPointer();

			pointerId = event.pointerId;
			originX = event.clientX;
			lastX = event.clientX;
			lastTime = event.timeStamp;
			originScroll = scroller.scrollLeft;
			dragging = false;
			velocity = 0;

			window.addEventListener("pointermove", onPointerMove);
			window.addEventListener("pointerup", onPointerUp);
			window.addEventListener("pointercancel", onPointerUp);
		}

		scroller.addEventListener("pointerdown", onPointerDown);
		scroller.addEventListener("wheel", stopInertia, { passive: true });
		scroller.addEventListener("touchstart", stopInertia, { passive: true });

		return () => {
			stopInertia();
			clearClickBlocker();
			finishPointer();
			scroller.removeEventListener("pointerdown", onPointerDown);
			scroller.removeEventListener("wheel", stopInertia);
			scroller.removeEventListener("touchstart", stopInertia);
		};
	};

	function toggleTag(tag: string, chip: HTMLElement) {
		if (performance.now() < ignoreTagClickUntil) {
			return;
		}

		activeTag = tag;
		settleResults();
		selectedTag = selectedTag === tag ? null : tag;
		filterAnnounced = true;
		if (searchable) {
			syncFilterUrl(committedQuery, selectedTag);
		}
		chip.scrollIntoView({ inline: "nearest", block: "nearest" });
	}

	function onTagToolbarKeydown(event: KeyboardEvent) {
		const key = event.key;
		const forward = key === "ArrowRight";
		const backward = key === "ArrowLeft";
		const home = key === "Home";
		const end = key === "End";

		if (!forward && !backward && !home && !end) {
			return;
		}

		const toolbar = event.currentTarget;
		const current = event.target;

		if (!(toolbar instanceof HTMLElement) || !(current instanceof HTMLButtonElement)) {
			return;
		}

		if (!current.hasAttribute("data-tag-chip")) {
			return;
		}

		const items = [
			...toolbar.querySelectorAll<HTMLButtonElement>("[data-tag-chip]"),
		];
		const index = items.indexOf(current);

		if (index < 0) {
			return;
		}

		let next = index;

		if (forward) {
			next = (index + 1) % items.length;
		} else if (backward) {
			next = (index - 1 + items.length) % items.length;
		} else if (home) {
			next = 0;
		} else {
			next = items.length - 1;
		}

		event.preventDefault();

		if (next === index) {
			return;
		}

		const nextTag = tags[next];
		const nextChip = items[next];

		if (!nextTag || !nextChip) {
			return;
		}

		activeTag = nextTag;
		nextChip.focus();
		nextChip.scrollIntoView({ inline: "nearest", block: "nearest" });
	}
</script>

{#if heading || tags.length > 0}
	<div
		class={cn(
			"sticky top-[calc(3rem+1px)] z-30 -mx-4 flex flex-col gap-4 border-b bg-background/80 px-4 py-3 backdrop-blur",
			!stuck && "border-transparent",
		)}
	>
		<div
			class="pointer-events-none absolute -top-px left-0 h-px w-px"
			aria-hidden="true"
			{@attach observeStuck}
		></div>
		{#if heading || searchable}
			<div class="flex items-center gap-4">
				{#if heading}
					<div class="shrink-0">
						{@render heading()}
					</div>
				{/if}
				{#if searchable}
					<div
						bind:this={searchRoot}
						class="ms-auto flex min-w-0 flex-1 justify-end sm:max-w-56"
						onfocusout={onSearchFocusOut}
					>
						<div
							class={cn(
								"w-8 min-w-0 shrink-0 overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:w-full",
								searchOpen && "w-full",
							)}
						>
							<label for={searchId} class="sr-only">글 검색</label>
							<InputGroup.Root
								class="has-[[data-slot=input-group-control]:focus-visible]:border-primary! has-[[data-slot=input-group-control]:focus-visible]:ring-0!"
								onpointerdown={openSearch}
							>
								<InputGroup.Addon
									class="max-sm:pointer-events-none max-sm:absolute max-sm:top-1/2 max-sm:left-2 max-sm:z-10 max-sm:-translate-y-1/2 max-sm:p-0!"
								>
									<RiSearchLine />
								</InputGroup.Addon>
								<InputGroup.Input
									bind:ref={searchInput}
									id={searchId}
									type="search"
									placeholder="검색"
									autocomplete="off"
									enterkeyhint="search"
									aria-controls={resultsId}
									bind:value={query}
									class={cn(
										"[&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none placeholder:transition-opacity placeholder:duration-200 sm:placeholder:opacity-100",
										searchOpen
											? "max-sm:pl-8! max-sm:placeholder:opacity-100 max-sm:placeholder:delay-150"
											: "max-sm:caret-transparent max-sm:pl-8! max-sm:placeholder:opacity-0",
									)}
									onfocus={() => {
										searchOpen = true;
									}}
									oninput={onQueryInput}
									onkeydown={onQueryKeydown}
								/>
								{#if query}
									<InputGroup.Addon align="inline-end">
										<InputGroup.Button
											size="icon-xs"
											aria-label="검색어 지우기"
											onclick={clearQuery}
										>
											<RiCloseLine />
										</InputGroup.Button>
									</InputGroup.Addon>
								{/if}
							</InputGroup.Root>
						</div>
					</div>
				{/if}
			</div>
		{/if}
		{#if tags.length > 0}
			<div
				role="toolbar"
				tabindex="-1"
				aria-label="태그 필터"
				aria-orientation="horizontal"
				aria-describedby={hintId}
				class="rounded-lg has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
				onkeydown={onTagToolbarKeydown}
			>
				<p id={hintId} class="sr-only">
					태그를 선택하면 해당 글만 보입니다. 같은 태그를 다시 누르면 해제됩니다.
				</p>
				<div
					class={cn(
						"cursor-grab touch-pan-x overflow-x-auto p-1 select-none overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-dragging:cursor-grabbing data-dragging:[&_button]:cursor-grabbing",
						canScrollLeft &&
							canScrollRight &&
							"[mask-image:linear-gradient(to_right,transparent,black_1.25rem,black_calc(100%-1.25rem),transparent)]",
						canScrollLeft &&
							!canScrollRight &&
							"[mask-image:linear-gradient(to_right,transparent,black_1.25rem)]",
						!canScrollLeft &&
							canScrollRight &&
							"[mask-image:linear-gradient(to_right,black_calc(100%-1.25rem),transparent)]",
					)}
					{@attach observeTagOverflow}
					{@attach enableTagDragScroll}
				>
					<div class="flex w-max gap-2">
						{#each tags as tag (tag)}
							{@const selected = selectedTag === tag}
							<button
								type="button"
								data-tag-chip
								tabindex={tag === toolbarTag ? 0 : -1}
								aria-pressed={selected}
								aria-controls={resultsId}
								class={cn(
									badgeVariants({ variant: selected ? "default" : "secondary" }),
									"cursor-pointer outline-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring",
									selected
										? "hover:bg-primary/80 active:bg-primary/80"
										: "hover:bg-selection active:bg-selection",
								)}
								onclick={(event) => toggleTag(tag, event.currentTarget)}
							>
								{tag}
							</button>
						{/each}
					</div>
				</div>
			</div>
		{/if}
	</div>
{/if}

<div id={resultsId}>
	<div class="sr-only" role="status" aria-atomic="true">
		{filterAnnounced ? filterStatus : ""}
	</div>
	{#if visibleItems.length === 0}
		<Empty.Root class="border">
			<Empty.Header>
				<Empty.Media variant="icon">
					{#if normalizedQuery}
						<RiSearchLine />
					{:else}
						<RiFileTextLine />
					{/if}
				</Empty.Media>
				<Empty.Title>글이 없습니다.</Empty.Title>
				<Empty.Description>
					{#if normalizedQuery && selectedTag}
						선택한 태그와 검색어에 해당하는 글이 없어요.
					{:else if normalizedQuery}
						검색어와 일치하는 글이 없어요.
					{:else if selectedTag}
						선택한 태그에 해당하는 글이 없어요.
					{:else}
						공개된 글이 아직 없어요.
					{/if}
				</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{:else}
		{#if hasFilter}
			<p class="text-muted-foreground mb-4 text-sm" aria-hidden="true">{visibleItems.length}개의 글</p>
		{/if}
		<ul class="grid gap-4 sm:grid-cols-2">
			{#each visibleItems as item (item.post.slug)}
				<li in:cardEnter>
					<PostCard post={item.post} snippet={item.snippet} headingLevel={cardHeadingLevel} />
				</li>
			{/each}
		</ul>
	{/if}
</div>
