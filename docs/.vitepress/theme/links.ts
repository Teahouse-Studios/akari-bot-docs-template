import type { Router } from "vitepress";

import { prefersReducedMotion } from "akari-ui-components/motion";

/** A path VitePress serves as a page: an `.html` file or no extension. */
export function isPagePath(pathname: string): boolean {
  const name = pathname.slice(pathname.lastIndexOf("/") + 1);
  return !name.includes(".") || /\.html?$/i.test(name);
}

function normalizePagePath(pathname: string): string {
  return pathname.replace(/(^|\/)index(\.html?)?$/i, "$1").replace(/\.html?$/i, "");
}

/**
 * Returns the hash when `nextHref` targets a non-text-fragment anchor on the
 * same page as `currentHref`, or `null` otherwise.
 */
export function resolveSamePageHash(currentHref: string, nextHref: string): string | null {
  let currentUrl: URL;
  let nextUrl: URL;
  try {
    currentUrl = new URL(currentHref);
    nextUrl = new URL(nextHref, currentUrl.href);
  } catch {
    return null;
  }
  if (!nextUrl.hash || nextUrl.hash.includes(":~:")) return null;
  if (nextUrl.origin !== currentUrl.origin) return null;
  if (nextUrl.search !== currentUrl.search) return null;
  if (normalizePagePath(nextUrl.pathname) !== normalizePagePath(currentUrl.pathname)) return null;
  return nextUrl.hash;
}

function focusAnchorTarget(target: HTMLElement): void {
  target.focus({ preventScroll: true });
  if (document.activeElement === target || target.hasAttribute("tabindex")) return;
  const restoreTabindex = () => {
    target.removeAttribute("tabindex");
    target.removeEventListener("blur", restoreTabindex);
  };
  target.setAttribute("tabindex", "-1");
  target.addEventListener("blur", restoreTabindex);
  target.focus({ preventScroll: true });
  if (document.activeElement !== target) restoreTabindex();
}

/**
 * Smooth-scrolls same-page anchor navigations through `router.onBeforeRouteChange`
 * so VitePress skips its instant `scrollTo`, while leaving cross-page navigation
 * and back/forward scroll restoration untouched.
 */
export function smoothScrollAnchors(router: Router): void {
  const previousBeforeRouteChange = router.onBeforeRouteChange;
  router.onBeforeRouteChange = async (href: string) => {
    if (previousBeforeRouteChange && (await previousBeforeRouteChange(href)) === false) {
      return false;
    }
    const hash = resolveSamePageHash(location.href, href);
    if (!hash) return undefined;
    let target: HTMLElement | null = null;
    try {
      target = document.getElementById(decodeURIComponent(hash).slice(1));
    } catch {
      return undefined;
    }
    if (!target) return undefined;
    const currentUrl = new URL(location.href);
    const nextUrl = new URL(href, currentUrl.href);
    if (nextUrl.hash !== currentUrl.hash) {
      history.replaceState({ scrollPosition: window.scrollY }, "");
      history.pushState({}, "", nextUrl.pathname + nextUrl.search + nextUrl.hash);
      window.dispatchEvent(
        new HashChangeEvent("hashchange", {
          oldURL: currentUrl.href,
          newURL: nextUrl.href,
        }),
      );
    }
    target.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
    focusAnchorTarget(target);
    return false;
  };
}

/**
 * Routes the links m3e components follow. A component with an `href`
 * (m3e-button, m3e-card, chips, list items and the like) follows it by
 * clicking a temporary anchor it adds to the page, and copies its own
 * `target` onto that anchor even when it has none, as an empty attribute.
 * VitePress leaves every anchor with a `target` to the browser, so the page
 * would load in full. An empty target opens in the same tab, so such an
 * anchor to a page of the site is routed as VitePress routes plain links.
 * An author's `target="_self"`, VitePress's way to ask for a full load, is
 * left alone.
 *
 * Registered after VitePress's own listener (from `enhanceApp`): a link it
 * has routed arrives here already handled.
 */
export function routeComponentLinks(router: Router): void {
  window.addEventListener(
    "click",
    (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.metaKey ||
        !(event.target instanceof Element)
      ) {
        return;
      }

      const link = event.target.closest("a");
      if (
        !link ||
        link.getAttribute("target") !== "" ||
        link.hasAttribute("download") ||
        link.closest(".vp-raw")
      ) {
        return;
      }

      const href = link.getAttribute("href");
      if (href === null) return;
      const url = new URL(href, link.baseURI);
      if (url.origin !== location.origin || !isPagePath(url.pathname)) return;

      event.preventDefault();
      void router.go(url.href);
    },
    { capture: true },
  );
}
