import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ref } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  route: { path: "/a" },
  router: {
    onBeforePageLoad: undefined as undefined | ((href: string) => boolean | void | Promise<boolean | void>),
    onAfterPageLoad: undefined as undefined | ((href: string) => void | Promise<void>),
  },
  contentUpdatedCbs: [] as Array<() => void>,
  unmountedCbs: [] as Array<() => void>,
}));

vi.mock("vitepress", () => ({
  useRoute: () => state.route,
  useRouter: () => state.router,
  onContentUpdated: (cb: () => void) => {
    state.contentUpdatedCbs.push(cb);
  },
}));

vi.mock("vue", async (importOriginal) => {
  const actual = await importOriginal<typeof import("vue")>();
  return {
    ...actual,
    onUnmounted: (cb: () => void) => {
      state.unmountedCbs.push(cb);
    },
  };
});

import { usePageTransition } from "../docs/.vitepress/theme/composables/usePageTransition";

class MockCSSTransition {
  transitionProperty: string;
  playState: AnimationPlayState = "running";
  finished: Promise<void>;
  resolveFinished!: () => void;

  constructor(property: string) {
    this.transitionProperty = property;
    this.finished = new Promise<void>((res) => {
      this.resolveFinished = () => {
        this.playState = "finished";
        res();
      };
    });
  }
}

class MockClassList {
  private readonly items = new Set<string>();
  add(name: string) {
    this.items.add(name);
  }
  remove(name: string) {
    this.items.delete(name);
  }
  contains(name: string) {
    return this.items.has(name);
  }
  replace(oldName: string, newName: string) {
    this.items.delete(oldName);
    this.items.add(newName);
  }
}

class MockStyle {
  private readonly map = new Map<string, string>();
  setProperty(name: string, value: string) {
    this.map.set(name, value);
  }
  removeProperty(name: string) {
    this.map.delete(name);
  }
  getPropertyValue(name: string) {
    return this.map.get(name) ?? "";
  }
  clear() {
    this.map.clear();
  }
}

interface MockElement {
  dir: string;
  classList: MockClassList;
  children: MockElement[];
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
  hasAttribute: (name: string) => boolean;
  removeAttribute: (name: string) => void;
  getBoundingClientRect: () => { top: number; left: number; width: number; height: number };
  getAnimations: () => Animation[];
}

function createMockElement(): MockElement {
  const attrs = new Map<string, string>();
  return {
    dir: "ltr",
    classList: new MockClassList(),
    children: [],
    setAttribute(name, value) {
      attrs.set(name, value);
    },
    getAttribute(name) {
      return attrs.get(name) ?? null;
    },
    hasAttribute(name) {
      return attrs.has(name);
    },
    removeAttribute(name) {
      attrs.delete(name);
    },
    getBoundingClientRect() {
      return { top: 0, left: 0, width: 100, height: 100 };
    },
    getAnimations() {
      return [];
    },
  };
}

function createRafHarness() {
  let nextId = 1;
  const queued = new Map<number, FrameRequestCallback>();
  const cancelled: number[] = [];

  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    const id = nextId++;
    queued.set(id, cb);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    cancelled.push(id);
    queued.delete(id);
  });

  return {
    queued,
    cancelled,
    flushAll() {
      const batch = [...queued.entries()];
      queued.clear();
      for (const [, cb] of batch) cb(performance.now());
    },
  };
}

function mountTransition(axis?: (from: string, to: string) => number) {
  const surface = createMockElement();
  surface.children.push(createMockElement());
  const element = ref<HTMLElement | null>(surface as unknown as HTMLElement);
  usePageTransition(element, axis);

  return {
    surface,
    unmount() {
      const cbs = [...state.unmountedCbs];
      state.unmountedCbs.length = 0;
      for (const cb of cbs) cb();
    },
  };
}

const rootStyle = new MockStyle();

beforeEach(() => {
  state.route.path = "/a";
  state.router.onBeforePageLoad = undefined;
  state.router.onAfterPageLoad = undefined;
  state.contentUpdatedCbs.length = 0;
  state.unmountedCbs.length = 0;
  rootStyle.clear();
  vi.stubGlobal("document", { documentElement: { style: rootStyle } });
  vi.stubGlobal("CSSTransition", MockCSSTransition);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("page transition CSS contract", () => {
  const css = readFileSync(
    resolve(import.meta.dirname, "../docs/.vitepress/theme/styles/base.css"),
    "utf8",
  );

  it("keeps opacity, transform, padding, and edge-strength in .akari-doc.is-leaving", () => {
    const match = /\.akari-doc\.is-leaving\s*\{([^}]*)\}/.exec(css);
    expect(match, ".akari-doc.is-leaving block").not.toBeNull();
    const block = match![1]!;
    const transitionMatch = /transition\s*:\s*([^;]+);/.exec(block);
    expect(transitionMatch, "transition declaration in .akari-doc.is-leaving").not.toBeNull();
    const transition = transitionMatch![1]!;

    expect(transition).toContain("opacity");
    expect(transition).toContain("transform");
    expect(transition).toContain("padding");
    expect(transition).toContain("--akari-doc-edge-strength");
  });

  it("preserves the full transition list on .akari-doc[data-axis].is-leaving/.is-entering", () => {
    const match =
      /\.akari-doc\[data-axis\]\.is-leaving,\s*\.akari-doc\[data-axis\]\.is-entering\s*\{([^}]*)\}/.exec(
        css,
      );
    expect(match, ".akari-doc[data-axis] leaving/entering block").not.toBeNull();
    const transitionMatch = /transition\s*:\s*([^;]+);/.exec(match![1]!);
    expect(transitionMatch, "transition declaration").not.toBeNull();
    const transition = transitionMatch![1]!;

    expect(transition).toContain("opacity");
    expect(transition).toContain("transform");
    expect(transition).toContain("padding");
    expect(transition).toContain("--akari-doc-edge-strength");
  });

  it("transitions opacity and transform on .akari-doc > .akari-doc__page without requiring [data-axis]", () => {
    const match = /\.akari-doc\s*>\s*\.akari-doc__page\s*\{([^}]*)\}/.exec(css);
    expect(match, ".akari-doc > .akari-doc__page block").not.toBeNull();
    const transitionMatch = /transition\s*:\s*([^;]+);/.exec(match![1]!);
    expect(transitionMatch, "transition declaration").not.toBeNull();
    const transition = transitionMatch![1]!;

    expect(transition).toContain("opacity");
    expect(transition).toContain("transform");
  });
});

describe("usePageTransition", () => {
  it("cancels pending enter rAF on rapid navigation during enter and ignores stale callbacks", async () => {
    const raf = createRafHarness();
    const mounted = mountTransition(() => 0);

    await state.router.onBeforePageLoad!("/b");
    state.route.path = "/b";
    state.contentUpdatedCbs.forEach((cb) => cb());

    expect(mounted.surface.classList.contains("is-entering")).toBe(true);
    expect(raf.queued.size).toBe(1);
    const staleEnterId = [...raf.queued.keys()][0]!;

    await state.router.onBeforePageLoad!("/c");
    expect(raf.cancelled).toContain(staleEnterId);
    expect(mounted.surface.classList.contains("is-leaving")).toBe(true);
    expect(mounted.surface.classList.contains("is-entering")).toBe(false);

    raf.flushAll();
    expect(mounted.surface.classList.contains("is-leaving")).toBe(true);

    mounted.unmount();
  });

  it("ignores stale generation after A -> B -> C -> B rapid navigation during leave", async () => {
    const raf = createRafHarness();
    const mounted = mountTransition(() => 0);

    const anim = new MockCSSTransition("opacity");
    mounted.surface.getAnimations = () => [anim as unknown as Animation];

    await state.router.onBeforePageLoad!("/b");
    const afterB1 = state.router.onAfterPageLoad!("/b");

    await state.router.onBeforePageLoad!("/c");

    await state.router.onBeforePageLoad!("/b");
    const afterB2 = state.router.onAfterPageLoad!("/b");

    state.route.path = "/b";
    anim.resolveFinished();
    await afterB1;
    await afterB2;
    await Promise.resolve();

    expect(raf.queued.size).toBe(1);
    raf.flushAll();
    expect(mounted.surface.classList.contains("is-entering")).toBe(true);

    raf.flushAll();
    expect(mounted.surface.classList.contains("is-entering")).toBe(false);
    expect(mounted.surface.classList.contains("is-leaving")).toBe(false);
    expect(rootStyle.getPropertyValue("--akari-ui-page-opacity")).toBe("1");

    mounted.unmount();
  });

  it("keeps data-axis during leave when crossing tab -> sidebar and removes it on enter", async () => {
    const raf = createRafHarness();
    const directions = new Map<string, number>([
      ["/a->/tab-2", 1],
      ["/tab-2->/guide", 0],
    ]);
    const mounted = mountTransition((from, to) => directions.get(`${from}->${to}`) ?? 0);

    await state.router.onBeforePageLoad!("/tab-2");
    expect(mounted.surface.getAttribute("data-axis")).toBe("forward");
    state.route.path = "/tab-2";
    state.contentUpdatedCbs.forEach((cb) => cb());
    expect(mounted.surface.classList.contains("is-entering")).toBe(true);

    await state.router.onBeforePageLoad!("/guide");
    expect(mounted.surface.getAttribute("data-axis")).toBe("forward");
    expect(mounted.surface.classList.contains("is-leaving")).toBe(true);

    state.route.path = "/guide";
    state.contentUpdatedCbs.forEach((cb) => cb());
    expect(mounted.surface.hasAttribute("data-axis")).toBe(false);
    expect(mounted.surface.classList.contains("is-entering")).toBe(true);

    raf.flushAll();
    mounted.unmount();
  });

  it("does not add data-axis mid-fade when crossing sidebar -> tab", async () => {
    const raf = createRafHarness();
    const directions = new Map<string, number>([
      ["/a->/guide", 0],
      ["/guide->/tab-2", 1],
    ]);
    const mounted = mountTransition((from, to) => directions.get(`${from}->${to}`) ?? 0);

    await state.router.onBeforePageLoad!("/guide");
    expect(mounted.surface.hasAttribute("data-axis")).toBe(false);
    expect(mounted.surface.classList.contains("is-leaving")).toBe(true);

    await state.router.onBeforePageLoad!("/tab-2");
    expect(mounted.surface.hasAttribute("data-axis")).toBe(false);
    expect(mounted.surface.classList.contains("is-leaving")).toBe(true);

    state.route.path = "/tab-2";
    state.contentUpdatedCbs.forEach((cb) => cb());
    expect(mounted.surface.hasAttribute("data-axis")).toBe(false);
    expect(mounted.surface.classList.contains("is-entering")).toBe(true);

    raf.flushAll();
    mounted.unmount();
  });

  it("applies data-axis immediately when clicking a tab after sidebar .is-entering clears and waits only on child opacity", async () => {
    const raf = createRafHarness();
    const directions = new Map<string, number>([
      ["/a->/guide", 0],
      ["/guide->/tab-2", 1],
    ]);
    const mounted = mountTransition((from, to) => directions.get(`${from}->${to}`) ?? 0);

    await state.router.onBeforePageLoad!("/guide");
    state.route.path = "/guide";
    state.contentUpdatedCbs.forEach((cb) => cb());
    raf.flushAll();
    expect(mounted.surface.classList.contains("is-entering")).toBe(false);
    expect(mounted.surface.classList.contains("is-leaving")).toBe(false);

    const parentOpacity = new MockCSSTransition("opacity");
    const parentTransform = new MockCSSTransition("transform");
    const childOpacity = new MockCSSTransition("opacity");
    mounted.surface.getAnimations = () => [
      parentOpacity as unknown as Animation,
      parentTransform as unknown as Animation,
    ];
    mounted.surface.children[0]!.getAnimations = () => [childOpacity as unknown as Animation];

    await state.router.onBeforePageLoad!("/tab-2");
    expect(mounted.surface.getAttribute("data-axis")).toBe("forward");
    expect(mounted.surface.classList.contains("is-leaving")).toBe(true);

    let afterResolved = false;
    const afterPromise = Promise.resolve(state.router.onAfterPageLoad!("/tab-2")).then(() => {
      afterResolved = true;
    });

    childOpacity.resolveFinished();
    await afterPromise;
    expect(afterResolved).toBe(true);
    expect(parentOpacity.playState).toBe("running");

    mounted.unmount();
  });

  it("removes data-axis immediately when clicking sidebar after tab .is-entering clears and waits only on surface opacity", async () => {
    const raf = createRafHarness();
    const directions = new Map<string, number>([
      ["/a->/tab-2", 1],
      ["/tab-2->/guide", 0],
    ]);
    const mounted = mountTransition((from, to) => directions.get(`${from}->${to}`) ?? 0);

    await state.router.onBeforePageLoad!("/tab-2");
    expect(mounted.surface.getAttribute("data-axis")).toBe("forward");
    state.route.path = "/tab-2";
    state.contentUpdatedCbs.forEach((cb) => cb());
    raf.flushAll();
    expect(mounted.surface.classList.contains("is-entering")).toBe(false);
    expect(mounted.surface.classList.contains("is-leaving")).toBe(false);

    const parentOpacity = new MockCSSTransition("opacity");
    const childOpacity = new MockCSSTransition("opacity");
    mounted.surface.getAnimations = () => [parentOpacity as unknown as Animation];
    mounted.surface.children[0]!.getAnimations = () => [childOpacity as unknown as Animation];

    await state.router.onBeforePageLoad!("/guide");
    expect(mounted.surface.hasAttribute("data-axis")).toBe(false);
    expect(mounted.surface.classList.contains("is-leaving")).toBe(true);

    let afterResolved = false;
    const afterPromise = Promise.resolve(state.router.onAfterPageLoad!("/guide")).then(() => {
      afterResolved = true;
    });

    parentOpacity.resolveFinished();
    await afterPromise;
    expect(afterResolved).toBe(true);
    expect(childOpacity.playState).toBe("running");

    mounted.unmount();
  });

  it("reveals same-route reload via fallbackFrame, and unmount cancels frames, clears vars, and restores hooks", async () => {
    const raf = createRafHarness();
    const origBefore = vi.fn();
    const origAfter = vi.fn();
    state.router.onBeforePageLoad = origBefore;
    state.router.onAfterPageLoad = origAfter;

    const mounted = mountTransition(() => 0);

    await state.router.onBeforePageLoad!("/a");
    await state.router.onAfterPageLoad!("/a");
    expect(mounted.surface.classList.contains("is-leaving")).toBe(true);
    expect(raf.queued.size).toBe(1);

    raf.flushAll();
    expect(mounted.surface.classList.contains("is-entering")).toBe(true);
    expect(raf.queued.size).toBe(1);
    const pendingEnterId = [...raf.queued.keys()][0]!;

    mounted.unmount();
    expect(raf.cancelled).toContain(pendingEnterId);
    expect(rootStyle.getPropertyValue("--akari-ui-page-opacity")).toBe("");
    expect(rootStyle.getPropertyValue("--akari-ui-page-translate-x")).toBe("");
    expect(rootStyle.getPropertyValue("--akari-ui-page-translate-y")).toBe("");
    expect(state.router.onBeforePageLoad).toBe(origBefore);
    expect(state.router.onAfterPageLoad).toBe(origAfter);
  });
});
