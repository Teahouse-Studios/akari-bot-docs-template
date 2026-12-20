<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";
import * as vitepress from "vitepress";

import { formatMessage } from "../../i18n";
import { AKARI_ENGLISH } from "../../i18n/languages";
import { useOptionalAkariConfig } from "../../composables/useAkariConfig";
import { isExternalLink } from "../../sidebar";

export type DocHintKind = "detail" | "tip" | "rule" | "limit";
export type DocHintPosition = "above" | "below" | "above-after" | "below-after";

interface RichTooltipElement extends HTMLElement {
  isOpen?: boolean;
  show?: () => Promise<void> | void;
  hide?: (restoreFocus?: boolean) => void;
}

type TextSegment = { text: string } | { code: string };
type InlineNode =
  | TextSegment
  | { link: { href: string; external: boolean; children: TextSegment[] } };

const OPEN_DELAY_MS = 60;
const HIDE_DELAY_MS = 200;
const VIEWPORT_MARGIN_PX = 12;
const MOBILE_MEDIA_QUERY = "(max-width: 640px)";
const SWIPE_DISMISS_PX = 50;

const KIND_ICON: Record<DocHintKind, string> = {
  detail: "info",
  tip: "lightbulb",
  rule: "rule",
  limit: "error",
};

const KIND_LABEL_KEY: Record<DocHintKind, keyof typeof AKARI_ENGLISH.messages> = {
  detail: "docHintDetail",
  tip: "docHintTip",
  rule: "docHintRule",
  limit: "docHintLimit",
};

// Track the single currently open hint across desktop tooltips and mobile bottom sheets.
let activeCloser: (() => void) | null = null;

function isSafeExternalHref(href: string): boolean {
  return /^(?:https?:\/\/|mailto:|\/\/)/i.test(href);
}

function isUnsafeScheme(href: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(href) && !isSafeExternalHref(href);
}

function resolveHref(rawHref: string): { href: string; external: boolean } | null {
  const trimmed = rawHref.trim();
  if (!trimmed || isUnsafeScheme(trimmed)) {
    return null;
  }
  if (isExternalLink(trimmed)) {
    return isSafeExternalHref(trimmed) ? { href: trimmed, external: true } : null;
  }
  if (trimmed.startsWith("#")) {
    return { href: trimmed, external: false };
  }
  const hashIndex = trimmed.indexOf("#");
  const withoutHash = hashIndex >= 0 ? trimmed.slice(0, hashIndex) : trimmed;
  const hash = hashIndex >= 0 ? trimmed.slice(hashIndex) : "";
  const queryIndex = withoutHash.indexOf("?");
  let path = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
  const query = queryIndex >= 0 ? withoutHash.slice(queryIndex) : "";
  if (/\/index\.md$/i.test(path)) {
    path = path.replace(/index\.md$/i, "");
  } else if (/^index\.md$/i.test(path)) {
    path = "./";
  } else if (/\.md$/i.test(path)) {
    path = path.slice(0, -3);
  }
  const normalized = `${path}${query}${hash}`;
  const withBase =
    typeof vitepress.withBase === "function" && normalized.startsWith("/")
      ? vitepress.withBase(normalized)
      : normalized;
  return { href: withBase, external: false };
}

function parseInlineCode(text: string): TextSegment[] {
  if (!text) {
    return [];
  }
  const segments: TextSegment[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    const start = text.indexOf("`", cursor);
    if (start < 0) {
      segments.push({ text: text.slice(cursor) });
      break;
    }
    const end = text.indexOf("`", start + 1);
    if (end < 0) {
      segments.push({ text: text.slice(cursor) });
      break;
    }
    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start) });
    }
    const code = text.slice(start + 1, end);
    if (code) {
      segments.push({ code });
    }
    cursor = end + 1;
  }
  return segments;
}

function findMarkdownLinkEnd(
  text: string,
  start: number,
): { label: string; href: string; end: number } | null {
  let bracketDepth = 0;
  let closeBracket = -1;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "`") {
      const codeEnd = text.indexOf("`", i + 1);
      if (codeEnd >= 0) {
        i = codeEnd;
        continue;
      }
    } else if (ch === "[") {
      bracketDepth += 1;
    } else if (ch === "]") {
      bracketDepth -= 1;
      if (bracketDepth === 0) {
        closeBracket = i;
        break;
      }
    }
  }
  if (closeBracket < 0 || text[closeBracket + 1] !== "(") {
    return null;
  }
  let parenDepth = 1;
  let closeParen = -1;
  for (let i = closeBracket + 2; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "(") {
      parenDepth += 1;
    } else if (ch === ")") {
      parenDepth -= 1;
      if (parenDepth === 0) {
        closeParen = i;
        break;
      }
    } else if (/\s/.test(ch)) {
      return null;
    }
  }
  if (closeParen < 0) {
    return null;
  }
  const label = text.slice(start + 1, closeBracket);
  const href = text.slice(closeBracket + 2, closeParen).trim();
  if (!label || !href) {
    return null;
  }
  return { label, href, end: closeParen + 1 };
}

function parseInlineNodes(line: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let cursor = 0;
  while (cursor < line.length) {
    const codeStart = line.indexOf("`", cursor);
    const linkStart = line.indexOf("[", cursor);
    const next =
      codeStart < 0
        ? linkStart
        : linkStart < 0
          ? codeStart
          : Math.min(codeStart, linkStart);
    if (next < 0) {
      nodes.push({ text: line.slice(cursor) });
      break;
    }
    if (next > cursor) {
      nodes.push({ text: line.slice(cursor, next) });
    }
    if (next === linkStart) {
      const parsedLink = findMarkdownLinkEnd(line, next);
      if (parsedLink) {
        const resolved = resolveHref(parsedLink.href);
        if (resolved) {
          nodes.push({
            link: {
              href: resolved.href,
              external: resolved.external,
              children: parseInlineCode(parsedLink.label),
            },
          });
        } else {
          nodes.push(...parseInlineCode(parsedLink.label));
        }
        cursor = parsedLink.end;
        continue;
      }
      nodes.push({ text: "[" });
      cursor = next + 1;
      continue;
    }
    const codeEnd = line.indexOf("`", next + 1);
    if (codeEnd < 0) {
      nodes.push({ text: line.slice(next) });
      break;
    }
    const code = line.slice(next + 1, codeEnd);
    if (code) {
      nodes.push({ code });
    }
    cursor = codeEnd + 1;
  }
  return nodes.reduce<InlineNode[]>((merged, node) => {
    const prev = merged[merged.length - 1];
    if ("text" in node && prev && "text" in prev) {
      prev.text += node.text;
    } else {
      merged.push(node);
    }
    return merged;
  }, []);
}

function splitParagraphLines(text: string): string[] {
  const lines: string[] = [];
  let current = "";
  let inCode = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "`") {
      if (!inCode) {
        if (text.indexOf("`", i + 1) >= 0) {
          inCode = true;
        }
      } else {
        inCode = false;
      }
      current += ch;
      continue;
    }
    if (!inCode) {
      if (ch === "\r" || ch === "\n") {
        if (ch === "\r" && text[i + 1] === "\n") {
          i += 1;
        }
        const trimmed = current.trim();
        if (trimmed) {
          lines.push(trimmed);
        }
        current = "";
        continue;
      }
      if (ch === "\\" && text[i + 1] === "n") {
        i += 1;
        const trimmed = current.trim();
        if (trimmed) {
          lines.push(trimmed);
        }
        current = "";
        continue;
      }
    }
    current += ch;
  }
  const trailing = current.trim();
  if (trailing) {
    lines.push(trailing);
  }
  return lines;
}

function parseParagraphs(text: string): InlineNode[][] {
  if (!text) {
    return [];
  }
  return splitParagraphLines(text).map((line) => parseInlineNodes(line));
}

const props = withDefaults(
  defineProps<{
    label?: string;
    title?: string;
    text?: string;
    kind?: DocHintKind;
    position?: DocHintPosition;
  }>(),
  {
    label: "",
    title: "",
    text: "",
    kind: "detail",
    position: "above",
  },
);

const akari = useOptionalAkariConfig();
const i18nMessages = computed(() => akari?.value.messages ?? AKARI_ENGLISH.messages);

function t(
  key: keyof typeof AKARI_ENGLISH.messages,
  params?: Readonly<Record<string, string | number>>,
): string {
  return formatMessage(i18nMessages.value[key], params);
}

const uid = useId();
const triggerId = computed(() => `doc-hint-trigger-${uid}`);
const tooltipId = computed(() => `doc-hint-panel-${uid}`);
const sheetTitleId = computed(() => `doc-hint-sheet-title-${uid}`);

const normalizedKind = computed<DocHintKind>(() =>
  props.kind in KIND_ICON ? props.kind : "detail",
);
const kindIcon = computed(() => KIND_ICON[normalizedKind.value]);
const resolvedLabel = computed(
  () => props.label.trim() || t(KIND_LABEL_KEY[normalizedKind.value]),
);
const headingText = computed(() => props.title.trim() || resolvedLabel.value);
const triggerAriaLabel = computed(() =>
  t("docHintOpenLabel", { label: headingText.value }),
);
const paragraphs = computed(() => parseParagraphs(props.text));

const mounted = ref(false);
const isMobile = ref(false);
const rootEl = ref<HTMLElement | null>(null);
const alignEnd = ref(false);
const triggerEl = ref<HTMLButtonElement | null>(null);
const tooltipEl = ref<RichTooltipElement | null>(null);
const isOpen = ref(false);
const sheetOpen = ref(false);
const pinned = ref(false);
const openedByHover = ref(false);
const hoveringTrigger = ref(false);
const hoveringTooltip = ref(false);
const dragOffsetY = ref(0);
const draggingSheet = ref(false);

const sheetDragStyle = computed<Record<string, string> | undefined>(() => {
  if (dragOffsetY.value <= 0) {
    return undefined;
  }
  return {
    transform: `translateY(${dragOffsetY.value}px)`,
    ...(draggingSheet.value ? { transition: "none" } : {}),
  };
});

let openTimer: ReturnType<typeof setTimeout> | null = null;
let hideTimer: ReturnType<typeof setTimeout> | null = null;
let boundBase: Element | null = null;
let positionObserver: MutationObserver | null = null;
let clampingPosition = false;
let clampRafId: number | null = null;
let documentListenersBound = false;
let mediaQuery: MediaQueryList | null = null;
let touchStartY: number | null = null;
let disposed = false;

function isMousePointer(event: Event): boolean {
  if ("pointerType" in event && typeof event.pointerType === "string") {
    return !event.pointerType || event.pointerType === "mouse";
  }
  return true;
}

function clearOpenTimer(): void {
  if (openTimer !== null) {
    clearTimeout(openTimer);
    openTimer = null;
  }
}

function clearHideTimer(): void {
  if (hideTimer !== null) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
}

function clearTimers(): void {
  clearOpenTimer();
  clearHideTimer();
}

function claimActiveCloser(): void {
  if (activeCloser && activeCloser !== closeSelf) {
    activeCloser();
  }
  activeCloser = closeSelf;
}

function releaseActiveCloser(): void {
  if (activeCloser === closeSelf) {
    activeCloser = null;
  }
}

function closeSelf(): void {
  closeHint(false);
}

function showTooltip(): void {
  if (isMobile.value) {
    return;
  }
  const tooltip = tooltipEl.value;
  if (!tooltip || typeof tooltip.show !== "function") {
    return;
  }
  claimActiveCloser();
  void tooltip.show();
}

function hideTooltip(restoreFocus = false): void {
  const tooltip = tooltipEl.value;
  if (tooltip && typeof tooltip.hide === "function") {
    tooltip.hide(restoreFocus);
  }
  if (restoreFocus && triggerEl.value && document.activeElement !== triggerEl.value) {
    triggerEl.value.focus();
  }
}

function openSheet(): void {
  clearTimers();
  claimActiveCloser();
  dragOffsetY.value = 0;
  draggingSheet.value = false;
  sheetOpen.value = true;
  isOpen.value = true;
  pinned.value = true;
  openedByHover.value = false;
  bindDocumentListeners();
}

function closeHint(restoreFocus = false): void {
  clearTimers();
  pinned.value = false;
  openedByHover.value = false;
  hoveringTooltip.value = false;
  dragOffsetY.value = 0;
  draggingSheet.value = false;
  releaseActiveCloser();
  if (sheetOpen.value) {
    sheetOpen.value = false;
    isOpen.value = false;
    unbindDocumentListeners();
    if (restoreFocus) {
      triggerEl.value?.focus();
    }
    return;
  }
  hideTooltip(restoreFocus);
  isOpen.value = false;
  unbindDocumentListeners();
  stopPositionTracking();
}

function scheduleHide(): void {
  clearHideTimer();
  hideTimer = setTimeout(() => {
    hideTimer = null;
    if (pinned.value || hoveringTrigger.value || hoveringTooltip.value) {
      return;
    }
    closeHint(false);
  }, HIDE_DELAY_MS);
}

function updateExpandDirection(): void {
  if (typeof window === "undefined" || isMobile.value) {
    alignEnd.value = false;
    return;
  }
  if (isOpen.value) {
    return;
  }
  const root = rootEl.value;
  if (!root) {
    return;
  }
  const rootRect = root.getBoundingClientRect();
  const expandInner = triggerEl.value?.querySelector<HTMLElement>(".doc-hint__expand-inner");
  const extraWidth = expandInner ? expandInner.scrollWidth : 0;
  const estimatedExtra =
    extraWidth > 0 ? extraWidth : Math.max(48, resolvedLabel.value.length * 14 + 22);
  const expandedWidth = rootRect.width + estimatedExtra;

  let boundLeft = VIEWPORT_MARGIN_PX;
  let boundRight = window.innerWidth - VIEWPORT_MARGIN_PX;
  let ancestor = root.parentElement;
  while (ancestor && ancestor !== document.body && ancestor !== document.documentElement) {
    const overflowX = window.getComputedStyle(ancestor).overflowX;
    if (
      overflowX === "hidden" ||
      overflowX === "clip" ||
      overflowX === "auto" ||
      overflowX === "scroll" ||
      ancestor.matches(
        ".akari-prose, .vp-doc, .chat-example, p, li, td, th, blockquote, dd, dt, h1, h2, h3, h4, h5, h6",
      )
    ) {
      const rect = ancestor.getBoundingClientRect();
      boundLeft = Math.max(boundLeft, rect.left + 4);
      boundRight = Math.min(boundRight, rect.right - 4);
    }
    ancestor = ancestor.parentElement;
  }

  const isRtl = window.getComputedStyle(root).direction === "rtl";
  const availableForward = isRtl ? rootRect.right - boundLeft : boundRight - rootRect.left;
  const availableBackward = isRtl ? boundRight - rootRect.left : rootRect.right - boundLeft;
  alignEnd.value = availableForward < expandedWidth && availableBackward > availableForward;
}

function onRootPointerEnterCapture(event: Event): void {
  const trigger = triggerEl.value;
  if (!trigger || !(event.target instanceof Node) || !trigger.contains(event.target)) {
    return;
  }
  // Intercept before m3e-rich-tooltip's HoverController so pinned text-only hints stay open.
  event.stopPropagation();
  if (isMobile.value || !isMousePointer(event)) {
    return;
  }
  updateExpandDirection();
  hoveringTrigger.value = true;
  clearHideTimer();
  if (isOpen.value || openTimer !== null) {
    return;
  }
  openTimer = setTimeout(() => {
    openTimer = null;
    if (!hoveringTrigger.value || isMobile.value) {
      return;
    }
    openedByHover.value = true;
    showTooltip();
  }, OPEN_DELAY_MS);
}

function onRootPointerLeaveCapture(event: Event): void {
  const trigger = triggerEl.value;
  if (!trigger || !(event.target instanceof Node) || !trigger.contains(event.target)) {
    return;
  }
  event.stopPropagation();
  if (isMobile.value || !isMousePointer(event)) {
    return;
  }
  hoveringTrigger.value = false;
  clearOpenTimer();
  if (pinned.value || hoveringTooltip.value) {
    return;
  }
  scheduleHide();
}

function onRootFocusCapture(event: Event): void {
  const trigger = triggerEl.value;
  if (!trigger || !(event.target instanceof Node) || !trigger.contains(event.target)) {
    return;
  }
  event.stopPropagation();
  if (event.type === "focusin") {
    updateExpandDirection();
  }
}

function onBasePointerEnter(event: Event): void {
  event.stopPropagation();
  if (!isMousePointer(event)) {
    return;
  }
  hoveringTooltip.value = true;
  clearHideTimer();
}

function onBasePointerLeave(event: Event): void {
  event.stopPropagation();
  if (!isMousePointer(event)) {
    return;
  }
  hoveringTooltip.value = false;
  if (pinned.value || hoveringTrigger.value) {
    return;
  }
  scheduleHide();
}

function detachBaseHoverListeners(): void {
  if (!boundBase) {
    return;
  }
  boundBase.removeEventListener("pointerenter", onBasePointerEnter, true);
  boundBase.removeEventListener("pointerleave", onBasePointerLeave, true);
  boundBase = null;
}

function attachBaseHoverListeners(): void {
  const base = tooltipEl.value?.shadowRoot?.querySelector(".base") ?? null;
  if (!base || base === boundBase) {
    return;
  }
  detachBaseHoverListeners();
  base.addEventListener("pointerenter", onBasePointerEnter, true);
  base.addEventListener("pointerleave", onBasePointerLeave, true);
  boundBase = base;
}

function clampTooltipToViewport(): void {
  if (clampingPosition || typeof window === "undefined" || isMobile.value) {
    return;
  }
  const base = tooltipEl.value?.shadowRoot?.querySelector<HTMLElement>(".base");
  if (!base) {
    return;
  }
  const rect = base.getBoundingClientRect();
  if (!rect.width) {
    return;
  }
  const viewportWidth = window.innerWidth;
  const maxRight = viewportWidth - VIEWPORT_MARGIN_PX;
  let shiftX = 0;
  if (viewportWidth - rect.width < VIEWPORT_MARGIN_PX * 3) {
    shiftX = Math.round((viewportWidth - rect.width) / 2) - rect.left;
  } else if (rect.left < VIEWPORT_MARGIN_PX) {
    shiftX = VIEWPORT_MARGIN_PX - rect.left;
  } else if (rect.right > maxRight) {
    shiftX = maxRight - rect.right;
  }
  if (Math.abs(shiftX) < 0.5) {
    return;
  }
  clampingPosition = true;
  try {
    const currentLeft = Number.parseFloat(base.style.left);
    if (Number.isFinite(currentLeft)) {
      base.style.left = `${currentLeft + shiftX}px`;
    } else {
      const currentRight = Number.parseFloat(base.style.right);
      if (Number.isFinite(currentRight)) {
        base.style.right = `${currentRight - shiftX}px`;
      }
    }
  } finally {
    clampingPosition = false;
  }
}

function scheduleClamp(): void {
  if (typeof requestAnimationFrame === "undefined") {
    clampTooltipToViewport();
    return;
  }
  if (clampRafId !== null) {
    cancelAnimationFrame(clampRafId);
  }
  clampRafId = requestAnimationFrame(() => {
    clampRafId = null;
    if (isOpen.value && !isMobile.value) {
      clampTooltipToViewport();
    }
  });
}

function stopPositionTracking(): void {
  if (clampRafId !== null && typeof cancelAnimationFrame !== "undefined") {
    cancelAnimationFrame(clampRafId);
    clampRafId = null;
  }
  if (positionObserver) {
    positionObserver.disconnect();
    positionObserver = null;
  }
  if (typeof window !== "undefined") {
    window.removeEventListener("resize", scheduleClamp);
  }
}

function startPositionTracking(): void {
  stopPositionTracking();
  if (isMobile.value) {
    return;
  }
  const base = tooltipEl.value?.shadowRoot?.querySelector<HTMLElement>(".base");
  if (!base) {
    return;
  }
  clampTooltipToViewport();
  scheduleClamp();
  if (typeof MutationObserver !== "undefined") {
    positionObserver = new MutationObserver(() => {
      if (isOpen.value && !clampingPosition) {
        clampTooltipToViewport();
      }
    });
    positionObserver.observe(base, { attributes: true, attributeFilter: ["style"] });
  }
  if (typeof window !== "undefined") {
    window.addEventListener("resize", scheduleClamp, { passive: true });
  }
}

function onDocumentKeyDown(event: KeyboardEvent): void {
  if (!isOpen.value) {
    return;
  }
  if (
    event.key === "Escape" &&
    !event.shiftKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.metaKey
  ) {
    event.preventDefault();
    event.stopPropagation();
    closeHint(true);
  }
}

function onDocumentPointerDown(event: PointerEvent): void {
  if (!isOpen.value || isMobile.value) {
    return;
  }
  const path = event.composedPath();
  if (
    (triggerEl.value && path.includes(triggerEl.value)) ||
    (tooltipEl.value && path.includes(tooltipEl.value)) ||
    (boundBase && path.includes(boundBase))
  ) {
    return;
  }
  closeHint(false);
}

function bindDocumentListeners(): void {
  if (documentListenersBound || typeof document === "undefined") {
    return;
  }
  document.addEventListener("keydown", onDocumentKeyDown, true);
  document.addEventListener("pointerdown", onDocumentPointerDown, true);
  documentListenersBound = true;
}

function unbindDocumentListeners(): void {
  if (!documentListenersBound || typeof document === "undefined") {
    return;
  }
  document.removeEventListener("keydown", onDocumentKeyDown, true);
  document.removeEventListener("pointerdown", onDocumentPointerDown, true);
  documentListenersBound = false;
}

function onRootClickCapture(event: MouseEvent): void {
  const trigger = triggerEl.value;
  if (!trigger || !(event.target instanceof Node) || !trigger.contains(event.target)) {
    return;
  }
  event.stopPropagation();
  clearTimers();
  if (isMobile.value) {
    if (sheetOpen.value) {
      closeHint(false);
    } else {
      openSheet();
    }
    return;
  }
  if (!isOpen.value) {
    updateExpandDirection();
    pinned.value = true;
    openedByHover.value = false;
    showTooltip();
    return;
  }
  if (openedByHover.value && !pinned.value) {
    pinned.value = true;
    openedByHover.value = false;
    return;
  }
  closeHint(false);
}

function onBodyClick(event: MouseEvent): void {
  const target = event.target;
  if (!(target instanceof Element)) {
    return;
  }
  if (target.closest("a")) {
    closeHint(false);
  }
}

function onExpandTransitionEnd(): void {
  if (isOpen.value && !isMobile.value) {
    scheduleClamp();
  }
}

function onTooltipToggle(event: Event): void {
  const state = (event as ToggleEvent).newState;
  if (state === "open") {
    if (isMobile.value) {
      hideTooltip(false);
      return;
    }
    isOpen.value = true;
    claimActiveCloser();
    attachBaseHoverListeners();
    bindDocumentListeners();
    startPositionTracking();
  } else if (state === "closed" && !sheetOpen.value) {
    isOpen.value = false;
    pinned.value = false;
    openedByHover.value = false;
    hoveringTooltip.value = false;
    releaseActiveCloser();
    clearTimers();
    unbindDocumentListeners();
    stopPositionTracking();
  }
}

function onSheetTouchStart(event: TouchEvent): void {
  if (event.touches.length !== 1) {
    return;
  }
  touchStartY = event.touches[0].clientY;
  draggingSheet.value = true;
}

function onSheetTouchMove(event: TouchEvent): void {
  if (touchStartY === null || event.touches.length !== 1) {
    return;
  }
  const delta = event.touches[0].clientY - touchStartY;
  dragOffsetY.value = delta > 0 ? delta : 0;
}

function onSheetTouchEnd(): void {
  if (touchStartY === null) {
    return;
  }
  const shouldClose = dragOffsetY.value > SWIPE_DISMISS_PX;
  touchStartY = null;
  draggingSheet.value = false;
  if (shouldClose) {
    closeHint(false);
  } else {
    dragOffsetY.value = 0;
  }
}

function onMediaChange(event: MediaQueryListEvent | MediaQueryList): void {
  const nextMobile = event.matches;
  if (nextMobile !== isMobile.value && isOpen.value) {
    closeHint(false);
  }
  isMobile.value = nextMobile;
}

watch(isMobile, (mobile) => {
  if (mobile && isOpen.value && !sheetOpen.value) {
    closeHint(false);
  }
});

onMounted(() => {
  mounted.value = true;
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    mediaQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
    isMobile.value = mediaQuery.matches;
    mediaQuery.addEventListener("change", onMediaChange);
  }
  attachBaseHoverListeners();
  if (typeof customElements !== "undefined" && typeof customElements.whenDefined === "function") {
    void customElements.whenDefined("m3e-rich-tooltip").then(() => {
      if (!disposed) {
        attachBaseHoverListeners();
      }
    });
  }
});

onBeforeUnmount(() => {
  disposed = true;
  clearTimers();
  releaseActiveCloser();
  unbindDocumentListeners();
  stopPositionTracking();
  detachBaseHoverListeners();
  mediaQuery?.removeEventListener("change", onMediaChange);
  mediaQuery = null;
});
</script>

<template>
  <span
    ref="rootEl"
    class="doc-hint"
    :class="[
      `doc-hint--${normalizedKind}`,
      { 'doc-hint--open': isOpen, 'doc-hint--align-end': alignEnd },
    ]"
    @click.capture="onRootClickCapture"
    @pointerenter.capture="onRootPointerEnterCapture"
    @pointerleave.capture="onRootPointerLeaveCapture"
    @focusin.capture="onRootFocusCapture"
    @focusout.capture="onRootFocusCapture"
  >
    <button
      :id="triggerId"
      ref="triggerEl"
      type="button"
      class="doc-hint__trigger"
      :aria-expanded="isOpen ? 'true' : 'false'"
      aria-haspopup="dialog"
      :aria-controls="isMobile ? sheetTitleId : tooltipId"
      :aria-describedby="isMobile ? undefined : tooltipId"
      :aria-label="triggerAriaLabel"
    >
      <m3e-icon class="doc-hint__icon" :name="kindIcon" aria-hidden="true"></m3e-icon>
      <span class="doc-hint__expand" @transitionend="onExpandTransitionEnd">
        <span class="doc-hint__expand-inner">
          <span class="doc-hint__label">{{ resolvedLabel }}</span>
          <m3e-icon class="doc-hint__cue" name="keyboard_arrow_down" aria-hidden="true"></m3e-icon>
        </span>
      </span>
    </button>
    <m3e-rich-tooltip
      :id="tooltipId"
      ref="tooltipEl"
      class="doc-hint__tooltip"
      :class="`doc-hint--${normalizedKind}`"
      :for="triggerId"
      :position="props.position"
      touch-gestures="off"
      @toggle="onTooltipToggle"
    >
      <span v-if="props.title" slot="subhead" class="doc-hint__title">
        <m3e-icon class="doc-hint__title-icon" :name="kindIcon" aria-hidden="true"></m3e-icon>
        <span class="doc-hint__title-text">{{ props.title }}</span>
      </span>
      <span class="doc-hint__body" @click="onBodyClick">
        <span
          v-for="(nodes, paraIndex) in paragraphs"
          :key="paraIndex"
          class="doc-hint__para"
        >
          <template v-for="(node, nodeIndex) in nodes" :key="nodeIndex">
            <a
              v-if="'link' in node"
              class="doc-hint__link"
              :href="node.link.href"
              :target="node.link.external ? '_blank' : undefined"
              :rel="node.link.external ? 'noreferrer noopener' : undefined"
            >
              <template v-for="(child, childIndex) in node.link.children" :key="childIndex">
                <code v-if="'code' in child" class="doc-hint__code">{{ child.code }}</code>
                <template v-else>{{ child.text }}</template>
              </template>
            </a>
            <code v-else-if="'code' in node" class="doc-hint__code">{{ node.code }}</code>
            <template v-else>{{ node.text }}</template>
          </template>
        </span>
        <span v-if="$slots.default" class="doc-hint__para doc-hint__slot">
          <slot />
        </span>
      </span>
    </m3e-rich-tooltip>
    <Teleport v-if="mounted && isMobile" to="body">
      <Transition name="doc-hint-sheet">
        <div
          v-if="sheetOpen"
          class="doc-hint-sheet__overlay"
          @click.self="closeHint(false)"
        >
          <div
            class="doc-hint-sheet"
            :class="`doc-hint--${normalizedKind}`"
            role="dialog"
            aria-modal="true"
            :aria-labelledby="sheetTitleId"
            :style="sheetDragStyle"
          >
            <button
              type="button"
              class="doc-hint-sheet__handle"
              :aria-label="headingText"
              @click="closeHint(false)"
              @touchstart.passive="onSheetTouchStart"
              @touchmove.passive="onSheetTouchMove"
              @touchend="onSheetTouchEnd"
              @touchcancel="onSheetTouchEnd"
            >
              <span class="doc-hint-sheet__pill" aria-hidden="true"></span>
            </button>
            <div class="doc-hint-sheet__header">
              <m3e-icon class="doc-hint-sheet__icon" :name="kindIcon" aria-hidden="true"></m3e-icon>
              <span :id="sheetTitleId" class="doc-hint-sheet__title">{{ headingText }}</span>
            </div>
            <div class="doc-hint-sheet__body" @click="onBodyClick">
              <p
                v-for="(nodes, paraIndex) in paragraphs"
                :key="paraIndex"
                class="doc-hint-sheet__para"
              >
                <template v-for="(node, nodeIndex) in nodes" :key="nodeIndex">
                  <a
                    v-if="'link' in node"
                    class="doc-hint__link"
                    :href="node.link.href"
                    :target="node.link.external ? '_blank' : undefined"
                    :rel="node.link.external ? 'noreferrer noopener' : undefined"
                  >
                    <template v-for="(child, childIndex) in node.link.children" :key="childIndex">
                      <code v-if="'code' in child" class="doc-hint__code">{{ child.code }}</code>
                      <template v-else>{{ child.text }}</template>
                    </template>
                  </a>
                  <code v-else-if="'code' in node" class="doc-hint__code">{{ node.code }}</code>
                  <template v-else>{{ node.text }}</template>
                </template>
              </p>
              <div v-if="$slots.default" class="doc-hint-sheet__para doc-hint__slot">
                <slot />
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </span>
</template>
