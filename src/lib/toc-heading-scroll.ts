import { prefersReducedMotion } from "svelte/motion";

const MIN_SCROLL_MS = 400;
const MAX_SCROLL_MS = 700;
const MS_PER_PX = 0.45;

type HeadingScrollHooks = {
	onStart?: () => void;
	onSettled?: () => void;
};

let headingScrollFrame = 0;
let headingScrollGeneration = 0;
let activeHooks: HeadingScrollHooks | null = null;

function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
	const sample = (t: number, a1: number, a2: number) => {
		const a = 1 - 3 * a2 + 3 * a1;
		const b = 3 * a2 - 6 * a1;
		return ((a * t + b) * t + 3 * a1) * t;
	};
	const slope = (t: number) => {
		const a = 3 * (1 - 3 * x2 + 3 * x1);
		const b = 2 * (3 * x2 - 6 * x1);
		return (a * t + b) * t + 3 * x1;
	};
	const solve = (x: number) => {
		let t = x;
		for (let i = 0; i < 8; i += 1) {
			const currentSlope = slope(t);
			if (Math.abs(currentSlope) < 1e-6) {
				break;
			}
			const error = sample(t, x1, x2) - x;
			if (Math.abs(error) < 1e-6) {
				return t;
			}
			t -= error / currentSlope;
		}
		return t;
	};

	return (x: number) => sample(solve(x), y1, y2);
}

const headingScrollEase = cubicBezier(0.22, 1, 0.36, 1);

function detachInterruptListeners() {
	window.removeEventListener("wheel", interruptHeadingScroll);
	window.removeEventListener("touchmove", interruptHeadingScroll);
	window.removeEventListener("keydown", stopHeadingScrollOnKey);
}

function settleHeadingScroll() {
	headingScrollFrame = 0;
	detachInterruptListeners();
	const hooks = activeHooks;
	activeHooks = null;
	hooks?.onSettled?.();
}

export function isModifiedClick(event: MouseEvent) {
	return (
		event.metaKey ||
		event.ctrlKey ||
		event.shiftKey ||
		event.altKey ||
		event.button !== 0
	);
}

export function stopTocHeadingScroll() {
	headingScrollGeneration += 1;
	if (headingScrollFrame) {
		cancelAnimationFrame(headingScrollFrame);
		headingScrollFrame = 0;
	}
	detachInterruptListeners();
	const hooks = activeHooks;
	activeHooks = null;
	hooks?.onSettled?.();
}

function interruptHeadingScroll() {
	stopTocHeadingScroll();
}

export function focusTocHeading(id: string) {
	const heading = document.getElementById(id);
	if (!(heading instanceof HTMLElement)) {
		return;
	}

	if (!heading.hasAttribute("tabindex")) {
		heading.tabIndex = -1;
	}

	heading.focus({ preventScroll: true });
}

function stopHeadingScrollOnKey(event: KeyboardEvent) {
	if (
		event.key === "ArrowUp" ||
		event.key === "ArrowDown" ||
		event.key === "PageUp" ||
		event.key === "PageDown" ||
		event.key === "Home" ||
		event.key === "End" ||
		event.key === " "
	) {
		interruptHeadingScroll();
	}
}

/** 목차 링크 클릭 시 헤딩으로 스크롤한다. 수정 키 클릭이면 false를 반환한다. */
export function scrollToTocHeading(
	event: MouseEvent,
	id: string,
	hooks?: HeadingScrollHooks,
): boolean {
	if (isModifiedClick(event)) {
		return false;
	}

	const heading = document.getElementById(id);
	if (!heading) {
		return false;
	}

	event.preventDefault();
	stopTocHeadingScroll();
	activeHooks = hooks ?? null;
	hooks?.onStart?.();
	focusTocHeading(id);

	const margin =
		Number.parseFloat(getComputedStyle(heading).scrollMarginTop) || 0;
	const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
	const top = Math.min(
		Math.max(0, heading.getBoundingClientRect().top + window.scrollY - margin),
		maxScroll,
	);
	const start = window.scrollY;
	const distance = top - start;
	history.pushState(history.state, "", `#${id}`);

	if (prefersReducedMotion.current || Math.abs(distance) < 1) {
		window.scrollTo({ top, behavior: "auto" });
		settleHeadingScroll();
		return true;
	}

	const duration = Math.min(
		MAX_SCROLL_MS,
		Math.max(MIN_SCROLL_MS, Math.abs(distance) * MS_PER_PX),
	);
	const started = performance.now();
	const generation = headingScrollGeneration;

	window.addEventListener("wheel", interruptHeadingScroll, { passive: true });
	window.addEventListener("touchmove", interruptHeadingScroll, {
		passive: true,
	});
	window.addEventListener("keydown", stopHeadingScrollOnKey);

	const step = (now: number) => {
		if (generation !== headingScrollGeneration) {
			return;
		}

		const progress = Math.min(1, (now - started) / duration);
		window.scrollTo({
			top: start + distance * headingScrollEase(progress),
			behavior: "auto",
		});

		if (progress < 1) {
			headingScrollFrame = requestAnimationFrame(step);
			return;
		}

		settleHeadingScroll();
	};

	headingScrollFrame = requestAnimationFrame(step);
	return true;
}
