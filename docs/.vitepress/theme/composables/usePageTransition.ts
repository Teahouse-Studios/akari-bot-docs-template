import { onUnmounted, type Ref } from "vue";
import { onContentUpdated, useRoute, useRouter } from "vitepress";

/**
 * Settles once the active transition's opacity fade ends (the children's in
 * axis mode, or the surface's own otherwise). A lift still running from an
 * interrupted fade-in is not waited for: it happens at zero opacity, where
 * it cannot be seen.
 */
function fadeSettled(element: HTMLElement, axisMode: boolean): Promise<void> {
  if (typeof CSSTransition === "undefined") return Promise.resolve();

  const targets = axisMode ? Array.from(element.children) : [element];
  const fades = targets
    .flatMap((node) =>
      typeof node.getAnimations === "function" ? node.getAnimations() : [],
    )
    .filter(
      (animation) =>
        animation instanceof CSSTransition &&
        animation.transitionProperty === "opacity",
    );

  return Promise.allSettled(fades.map((animation) => animation.finished)).then(
    () => undefined,
  );
}

/** The path a page load commits to `route.path`, as VitePress derives it. */
function loadPath(href: string): string {
  return new URL(href, "http://a.com").pathname;
}

/**
 * Fades the outgoing page out and the incoming page in with a slight lift.
 *
 * The fade-out starts as soon as a page load begins and runs while the next
 * page is fetched; the content swap waits for it, and the fade-in starts
 * once the new content has rendered. The motion itself lives in CSS
 * (`.is-leaving` / `.is-entering` on the element), so it follows the m3e
 * motion tokens and reduced-motion preferences. Same-page anchor jumps do
 * not load a page and are not animated.
 *
 * Only the page the reader asked for last brings the surface back. Clicking
 * again while a page loads would otherwise let an intermediate page flash
 * in: VitePress still commits a page whose load was already past its last
 * check, and the page being left can re-render while it fades out.
 *
 * `axis` orders sibling pages, such as the tabs of one group: 1 when the
 * next page comes after the current one, -1 when before, 0 otherwise.
 * Between siblings the surface stays and only its content moves, sideways
 * along that order (`data-axis` on the element).
 */
export function usePageTransition(
  element: Ref<HTMLElement | null>,
  axis?: (from: string, to: string) => number,
): void {
  const router = useRouter();
  const route = useRoute();
  const previousBeforeLoad = router.onBeforePageLoad;
  const previousAfterLoad = router.onAfterPageLoad;

  let generation = 0;
  let activeDirection = 0;
  let nextDirection = 0;
  let enterFrame: number | null = null;
  let fallbackFrame: number | null = null;
  let leaving: Promise<void> = Promise.resolve();
  // Path of the latest page load until it is on screen.
  let target: string | null = null;

  function applyAxis(surface: HTMLElement | null, dir: number): void {
    activeDirection = dir;
    if (!surface) return;
    if (dir > 0) {
      surface.setAttribute("data-axis", "forward");
    } else if (dir < 0) {
      surface.setAttribute("data-axis", "backward");
    } else {
      surface.removeAttribute("data-axis");
    }
  }

  function cancelFrames(): void {
    if (enterFrame !== null) {
      cancelAnimationFrame(enterFrame);
      enterFrame = null;
    }
    if (fallbackFrame !== null) {
      cancelAnimationFrame(fallbackFrame);
      fallbackFrame = null;
    }
  }

  function publishTransitionVars(
    opacity: string,
    x: string,
    y: string,
  ): void {
    if (typeof document === "undefined") return;
    const style = document.documentElement.style;
    style.setProperty("--akari-ui-page-opacity", opacity);
    style.setProperty("--akari-ui-page-translate-x", x);
    style.setProperty("--akari-ui-page-translate-y", y);
  }

  function clearTransitionVars(): void {
    if (typeof document === "undefined") return;
    const style = document.documentElement.style;
    style.removeProperty("--akari-ui-page-opacity");
    style.removeProperty("--akari-ui-page-translate-x");
    style.removeProperty("--akari-ui-page-translate-y");
  }

  function leave(): Promise<void> {
    const surface = element.value;
    if (!surface) return Promise.resolve();

    cancelFrames();
    surface.classList.remove("is-entering");
    surface.classList.add("is-leaving");
    if (activeDirection !== 0) {
      const shift = activeDirection * (surface.dir === "rtl" ? -30 : 30);
      publishTransitionVars("0", `${-shift}px`, "0px");
    } else {
      publishTransitionVars("0", "0px", "0px");
    }
    return fadeSettled(surface, activeDirection !== 0);
  }

  function enter(): void {
    const surface = element.value;
    if (!surface?.classList.contains("is-leaving")) return;
    if (target !== null && route.path !== target) return;

    cancelFrames();
    target = null;
    applyAxis(surface, nextDirection);
    const current = generation;
    const shift = activeDirection * (surface.dir === "rtl" ? -30 : 30);
    surface.classList.replace("is-leaving", "is-entering");
    publishTransitionVars(
      "0",
      `${activeDirection !== 0 ? shift : 0}px`,
      activeDirection !== 0 ? "0px" : "16px",
    );
    // Commit the lowered, transparent start state before releasing it.
    void surface.getBoundingClientRect();
    enterFrame = requestAnimationFrame(() => {
      enterFrame = null;
      if (current === generation) {
        surface.classList.remove("is-entering");
        publishTransitionVars("1", "0px", "0px");
      }
    });
  }

  router.onBeforePageLoad = async (href) => {
    if ((await previousBeforeLoad?.(href)) === false) return false;

    generation += 1;
    target = loadPath(href);
    const requestedDirection = axis?.(route.path, target) ?? 0;
    const surface = element.value;

    if (surface) {
      const hasAxis = surface.hasAttribute("data-axis");
      const leavingOrEntering =
        surface.classList.contains("is-leaving") ||
        surface.classList.contains("is-entering");

      if (leavingOrEntering && hasAxis && requestedDirection === 0) {
        // Keep current data-axis while leaving; clear it at opacity: 0 on enter.
        nextDirection = 0;
      } else if (leavingOrEntering && !hasAxis && requestedDirection !== 0) {
        // Surface is already fading out / hidden; keep surface mode so it does not flash to opacity 1.
        activeDirection = 0;
        nextDirection = 0;
      } else {
        applyAxis(surface, requestedDirection);
        nextDirection = requestedDirection;
      }
    } else {
      activeDirection = requestedDirection;
      nextDirection = requestedDirection;
    }

    leaving = leave();
  };

  router.onAfterPageLoad = async (href) => {
    const current = generation;
    await previousAfterLoad?.(href);
    await leaving;

    // The route commits right after this hook and the new content reports
    // itself through onContentUpdated. Reloading the page already on screen
    // renders nothing new, so the next frame reveals it as well.
    if (current === generation && loadPath(href) === target) {
      if (fallbackFrame !== null) {
        cancelAnimationFrame(fallbackFrame);
        fallbackFrame = null;
      }
      fallbackFrame = requestAnimationFrame(() => {
        fallbackFrame = null;
        if (current === generation) enter();
      });
    }
  };

  onContentUpdated(enter);

  onUnmounted(() => {
    cancelFrames();
    clearTransitionVars();
    router.onBeforePageLoad = previousBeforeLoad;
    router.onAfterPageLoad = previousAfterLoad;
  });
}
