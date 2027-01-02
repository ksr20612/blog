<script lang="ts">
	import RiFileListLine from "remixicon-svelte/icons/file-list-line";
	import { buttonVariants } from "$lib/components/ui/button/index.js";
	import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
	import type { TocItem } from "$lib/types";
	import {
		focusTocHeading,
		isModifiedClick,
		scrollToTocHeading,
	} from "$lib/toc-heading-scroll";
	import { cn } from "$lib/utils.js";
	import { floatingActionButtonClass } from "./back-to-top.svelte";

	let { items }: { items: TocItem[] } = $props();

	let open = $state(false);

	function onItemClick(event: MouseEvent, id: string) {
		if (isModifiedClick(event)) {
			return;
		}

		event.preventDefault();
		open = false;
		requestAnimationFrame(() => {
			scrollToTocHeading(event, id);
			// 메뉴가 닫히며 트리거로 포커스를 되돌리므로, 그 다음에 헤딩으로 옮긴다
			requestAnimationFrame(() => {
				focusTocHeading(id);
			});
		});
	}
</script>

{#if items.length > 0}
	<div class="toc:hidden">
		<DropdownMenu.Root bind:open>
			<DropdownMenu.Trigger
				class={cn(
					buttonVariants({ variant: "outline", size: "icon-lg" }),
					floatingActionButtonClass,
				)}
				aria-label="목차"
			>
				<RiFileListLine aria-hidden="true" />
			</DropdownMenu.Trigger>
			<DropdownMenu.Content
				side="top"
				align="end"
				sideOffset={8}
				class="flex max-h-72 w-64 max-w-[min(16rem,calc(100vw-2rem))] flex-col overflow-hidden"
			>
				<div class="bg-popover shrink-0">
					<DropdownMenu.Label>목차</DropdownMenu.Label>
					<DropdownMenu.Separator />
				</div>
				<div class="min-h-0 flex-1 overflow-y-auto">
					<DropdownMenu.Group>
						{#each items as item (item.id)}
							<DropdownMenu.Item class={cn("whitespace-normal", item.depth === 3 && "pl-6")}>
								{#snippet child({ props })}
									<a href="#{item.id}" {...props} onclick={(event) => onItemClick(event, item.id)}>
										{item.text}
									</a>
								{/snippet}
							</DropdownMenu.Item>
						{/each}
					</DropdownMenu.Group>
				</div>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>
{/if}
