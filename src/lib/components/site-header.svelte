<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { Button, buttonVariants } from "$lib/components/ui/button/index.js";
	import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
	import logo from "$lib/assets/favicon-32x32.png";
	import { site } from "$lib/site";
	import { cn } from "$lib/utils.js";
	import RiAccountCircleLine from "remixicon-svelte/icons/account-circle-line";
	import RiGithubFill from "remixicon-svelte/icons/github-fill";
	import RiMenuLine from "remixicon-svelte/icons/menu-line";
	import ThemeToggle from "./theme-toggle.svelte";

	const links = [
		{ href: resolve("/"), label: "Home", route: "/" },
		{ href: resolve("/posts"), label: "Posts", route: "/posts" },
		{ href: resolve("/threads"), label: "Threads", route: "/threads" },
	] as const;

	const titleDot = site.title.lastIndexOf(".");
	const titleHead = titleDot === -1 ? site.title : site.title.slice(0, titleDot);
	const titleTail = titleDot === -1 ? "" : site.title.slice(titleDot + 1);

	function isCurrent(route: string) {
		const id = page.route.id;
		if (!id) {
			return false;
		}

		if (route === "/") {
			return id === "/";
		}

		return id === route || id.startsWith(`${route}/`);
	}

	const iconButtonClass =
		"bg-card ring-1 ring-[#efeeeb] hover:bg-card hover:ring-foreground/20 dark:ring-foreground/10 dark:hover:bg-card";
</script>

{#snippet profileLink()}
	<Button
		href={site.profile}
		target="_blank"
		rel="noreferrer"
		variant="outline"
		size="icon"
		class={iconButtonClass}
		aria-label="프로필, 새 탭에서 열림"
	>
		<RiAccountCircleLine />
	</Button>
{/snippet}

{#snippet githubLink()}
	<Button
		href={site.github}
		target="_blank"
		rel="noreferrer"
		variant="outline"
		size="icon"
		class={iconButtonClass}
		aria-label="GitHub, 새 탭에서 열림"
	>
		<RiGithubFill />
	</Button>
{/snippet}

<header class="border-b bg-background/80 sticky top-0 z-40 backdrop-blur">
	<div class="mx-auto flex h-12 max-w-4xl items-center justify-between gap-4 px-4">
		<a
			href={resolve("/")}
			class="inline-flex items-center gap-1.5 rounded-md font-medium tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
		>
			<img src={logo} alt="" width="16" height="16" class="size-4 shrink-0" />
			<span>{titleHead}<span class="text-primary">.{titleTail}</span></span>
		</a>

		<div class="hidden items-center gap-1 md:flex">
			<nav class="flex items-center gap-1">
				{#each links as link (link.href)}
					{@const current = isCurrent(link.route)}
					<Button
						variant="ghost"
						href={link.href}
						aria-current={current ? "page" : undefined}
						class={current ? "text-primary hover:text-primary" : undefined}
					>
						{link.label}
					</Button>
				{/each}
			</nav>
			{@render profileLink()}
			{@render githubLink()}
			<ThemeToggle class={iconButtonClass} />
		</div>

		<div class="flex items-center gap-1 md:hidden">
			{@render profileLink()}
			{@render githubLink()}
			<ThemeToggle class={iconButtonClass} />
			<DropdownMenu.Root>
				<DropdownMenu.Trigger
					class={cn(
						buttonVariants({ variant: "outline", size: "icon" }),
						iconButtonClass,
						"cursor-pointer",
					)}
					aria-label="메뉴 열기"
				>
					<RiMenuLine />
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end" sideOffset={6} class="w-56">
					<DropdownMenu.Group>
						{#each links as link (link.href)}
							{@const current = isCurrent(link.route)}
							<DropdownMenu.Item
								class={cn("px-3", current && "text-primary focus:text-primary")}
							>
								{#snippet child({ props })}
									<a href={link.href} {...props} aria-current={current ? "page" : undefined}>
										{link.label}
									</a>
								{/snippet}
							</DropdownMenu.Item>
						{/each}
					</DropdownMenu.Group>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>
	</div>
</header>
