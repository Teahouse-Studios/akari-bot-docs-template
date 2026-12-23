import {
  createNavigationGuardRegistry,
  createUiPlugin,
  provideGpuTier,
  provideUiContext,
  provideUiMessages,
  provideUiVariants,
  type AkariHostPlugin,
  type AkariMessagesOverride,
  type AkariNavigationGuardRegistry,
  type AkariUiPlugin,
  type AkariVariantMap,
} from "akari-ui-components/core";
import imageColors from "virtual:akari-image-colors";
import { useData, useRouter, withBase, type Router } from "vitepress";
import {
  inject,
  type App,
  type Component,
  type ComputedRef,
  type InjectionKey,
} from "vue";
import { AKARI_CONTENT_ID } from "../constants";
import { lookupImageMeta } from "../heroColorCache";
import type { AkariMessages, ResolvedAkariThemeConfig } from "../types";

const AKARI_NAV_GUARDS_KEY: InjectionKey<AkariNavigationGuardRegistry> = Symbol(
  "akari-nav-guards",
);

const routerGuardRegistries = new WeakMap<Router, AkariNavigationGuardRegistry>();

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function assignIfPresent(
  target: Record<string, string>,
  key: string,
  value: string | undefined,
): void {
  if (typeof value === "string" && value.length > 0) {
    target[key] = value;
  }
}

export function resolveVitePressUrl(
  href: string,
  applyBase: (path: string) => string = withBase,
): string {
  if (href.startsWith("/") && !href.startsWith("//")) {
    return applyBase(href);
  }
  return href;
}

export function mapGeneratedLabelsToReferenceMessages(
  labels: Record<string, string>,
): Record<string, string> {
  const reference: Record<string, string> = {};
  assignIfPresent(reference, "schemaFieldColumn", labels.gen_field);
  assignIfPresent(reference, "schemaTypeColumn", labels.gen_type);
  assignIfPresent(reference, "schemaDefaultColumn", labels.gen_default);
  assignIfPresent(reference, "schemaDescriptionColumn", labels.gen_comment);
  assignIfPresent(reference, "cliDescriptionColumn", labels.gen_comment);
  assignIfPresent(reference, "schemaRequiredTag", labels.gen_required);
  assignIfPresent(reference, "cliRequiredTag", labels.gen_required);
  if (typeof labels.gen_secret === "string" && labels.gen_secret.length > 0) {
    reference.schemaSecretTag = labels.gen_secret;
    const stripped = labels.gen_secret.replace(/^[（(]|[)）]$/g, "");
    if (stripped.length > 0) reference.schemaSecretBadge = stripped;
  }
  assignIfPresent(reference, "placeholder", labels.gen_placeholder);
  assignIfPresent(reference, "boolTrue", labels.gen_true);
  assignIfPresent(reference, "boolFalse", labels.gen_false);
  if (
    typeof labels.gen_missing_config === "string" &&
    labels.gen_missing_config.length > 0
  ) {
    reference.schemaMissing = labels.gen_missing_config.replace(
      /\{table\}/g,
      "{schema}",
    );
  }
  assignIfPresent(reference, "schemaEmpty", labels.gen_empty_config);
  assignIfPresent(reference, "schemaLocationLabel", labels.gen_config_location);
  assignIfPresent(reference, "capabilityColumn", labels.gen_capability);
  assignIfPresent(reference, "statusColumn", labels.gen_status);
  assignIfPresent(reference, "targetColumn", labels.gen_package);
  assignIfPresent(reference, "supportedLabel", labels.gen_supported);
  assignIfPresent(reference, "capabilityMissing", labels.gen_missing_features);
  assignIfPresent(reference, "cliOptionColumn", labels.gen_option);
  assignIfPresent(reference, "cliValueColumn", labels.gen_value);
  assignIfPresent(reference, "cliFlagLabel", labels.gen_flag);
  assignIfPresent(reference, "cliArgumentsLabel", labels.gen_arguments);
  assignIfPresent(reference, "paramRequired", labels.gen_argument_required);
  assignIfPresent(reference, "paramOptional", labels.gen_argument_optional);
  assignIfPresent(reference, "cliMissingCommand", labels.gen_missing_command);
  assignIfPresent(reference, "aliasLabel", labels.gen_alias_label);
  return reference;
}

export function mapThemeMessagesToUiMessages(
  messages: Partial<AkariMessages>,
): AkariMessagesOverride {
  const docHint: Record<string, string> = {};
  assignIfPresent(docHint, "detail", messages.docHintDetail);
  assignIfPresent(docHint, "tip", messages.docHintTip);
  assignIfPresent(docHint, "rule", messages.docHintRule);
  assignIfPresent(docHint, "limit", messages.docHintLimit);
  assignIfPresent(docHint, "openLabel", messages.docHintOpenLabel);
  assignIfPresent(docHint, "close", messages.docHintClose);

  const imagePreview: Record<string, string> = {};
  assignIfPresent(imagePreview, "preview", messages.imagePreview);
  assignIfPresent(imagePreview, "previewNoAlt", messages.imagePreviewNoAlt);
  assignIfPresent(imagePreview, "open", messages.imagePreviewOpen);
  assignIfPresent(imagePreview, "zoomIn", messages.imagePreviewZoomIn);
  assignIfPresent(imagePreview, "zoomOut", messages.imagePreviewZoomOut);
  assignIfPresent(imagePreview, "zoomStatus", messages.imagePreviewZoomStatus);
  assignIfPresent(imagePreview, "rotateLeft", messages.imagePreviewRotateLeft);
  assignIfPresent(imagePreview, "rotateRight", messages.imagePreviewRotateRight);
  assignIfPresent(imagePreview, "resetView", messages.imagePreviewResetView);
  assignIfPresent(imagePreview, "close", messages.imagePreviewClose);

  const search: Record<string, string> = {};
  assignIfPresent(search, "placeholder", messages.searchPlaceholder);
  assignIfPresent(search, "label", messages.searchLabel);
  assignIfPresent(search, "shortcutLabel", messages.searchShortcutLabel);
  assignIfPresent(search, "close", messages.searchClose);
  assignIfPresent(search, "introTitle", messages.searchIntroTitle);
  assignIfPresent(search, "introText", messages.searchIntroText);
  assignIfPresent(search, "introShortcut", messages.searchIntroShortcut);
  assignIfPresent(search, "loading", messages.searchLoading);
  assignIfPresent(search, "errorTitle", messages.searchErrorTitle);
  assignIfPresent(search, "retry", messages.searchRetry);
  assignIfPresent(search, "emptyTitle", messages.searchEmptyTitle);
  assignIfPresent(search, "emptyText", messages.searchEmptyText);
  assignIfPresent(search, "resultCountOne", messages.searchResultCountOne);
  assignIfPresent(search, "resultCount", messages.searchResultCount);
  assignIfPresent(search, "resultsLabel", messages.searchResultsLabel);
  assignIfPresent(search, "resultPage", messages.searchResultPage);
  assignIfPresent(search, "hintSelect", messages.searchHintSelect);
  assignIfPresent(search, "hintOpen", messages.searchHintOpen);
  assignIfPresent(search, "hintClose", messages.searchHintClose);
  assignIfPresent(search, "failed", messages.searchFailed);

  const loadingBar: Record<string, string> = {};
  assignIfPresent(loadingBar, "label", messages.loadingLabel);

  const reading: Record<string, string> = {};
  assignIfPresent(reading, "tocOverline", messages.tocOverline);
  assignIfPresent(reading, "tocButton", messages.tocButton);
  assignIfPresent(reading, "backToTop", messages.backToTop);
  assignIfPresent(reading, "pagerLabel", messages.pagerLabel);
  assignIfPresent(reading, "previousPage", messages.previousPage);
  assignIfPresent(reading, "nextPage", messages.nextPage);

  const settings: Record<string, string> = {};
  assignIfPresent(settings, "title", messages.settingsTitle);
  assignIfPresent(settings, "close", messages.settingsClose);
  assignIfPresent(settings, "color", messages.settingsColor);
  assignIfPresent(settings, "variant", messages.settingsVariant);
  assignIfPresent(settings, "contrast", messages.settingsContrast);
  assignIfPresent(settings, "motion", messages.settingsMotion);
  assignIfPresent(settings, "direction", messages.settingsDirection);
  assignIfPresent(settings, "textSize", messages.settingsTextSize);
  assignIfPresent(settings, "schemeLight", messages.schemeLight);
  assignIfPresent(settings, "schemeAuto", messages.schemeAuto);
  assignIfPresent(settings, "schemeDark", messages.schemeDark);
  assignIfPresent(settings, "schemeTime", messages.schemeTime);
  assignIfPresent(settings, "schemeChanged", messages.schemeChanged);
  assignIfPresent(
    settings,
    "schemeChangedFollowing",
    messages.schemeChangedFollowing,
  );
  assignIfPresent(settings, "contrastStandard", messages.contrastStandard);
  assignIfPresent(settings, "contrastMedium", messages.contrastMedium);
  assignIfPresent(settings, "contrastHigh", messages.contrastHigh);
  assignIfPresent(settings, "motionStandard", messages.motionStandard);
  assignIfPresent(settings, "motionExpressive", messages.motionExpressive);
  assignIfPresent(settings, "directionAuto", messages.directionAuto);
  assignIfPresent(settings, "directionLtr", messages.directionLtr);
  assignIfPresent(settings, "directionRtl", messages.directionRtl);

  const chat: Record<string, string> = {};
  assignIfPresent(chat, "label", messages.chatExample);
  assignIfPresent(chat, "reset", messages.chatExampleReset);
  assignIfPresent(chat, "loading", messages.chatExampleLoading);
  assignIfPresent(chat, "deleted", messages.chatExampleDeleted);
  assignIfPresent(chat, "imageError", messages.chatExampleImageError);
  assignIfPresent(chat, "resultsLoaded", messages.chatExampleResultsLoaded);
  assignIfPresent(chat, "resetDone", messages.chatExampleResetDone);
  assignIfPresent(chat, "divider", messages.chatExampleDivider);
  assignIfPresent(chat, "viewImage", messages.chatExampleViewImage);
  assignIfPresent(chat, "viewImageNoAlt", messages.chatExampleViewImageNoAlt);
  assignIfPresent(chat, "viewLarge", messages.chatExampleViewLarge);
  assignIfPresent(chat, "actions", messages.chatExampleActions);
  assignIfPresent(chat, "dismiss", messages.chatExampleDismiss);
  assignIfPresent(chat, "button", messages.chatExampleButton);

  const fluidDemo: Record<string, string> = {};
  for (const [key, value] of Object.entries(messages)) {
    if (
      (key.startsWith("fluidDemo") || key.startsWith("vineSeed")) &&
      typeof value === "string" &&
      value.length > 0
    ) {
      fluidDemo[key] = value;
    }
  }

  const result: Record<string, Record<string, string>> = {};
  if (Object.keys(docHint).length > 0) result.docHint = docHint;
  if (Object.keys(imagePreview).length > 0) result.imagePreview = imagePreview;
  if (Object.keys(search).length > 0) result.search = search;
  if (Object.keys(loadingBar).length > 0) result.loadingBar = loadingBar;
  if (Object.keys(reading).length > 0) result.reading = reading;
  if (Object.keys(settings).length > 0) result.settings = settings;
  if (Object.keys(chat).length > 0) result.chat = chat;
  if (Object.keys(fluidDemo).length > 0) result.fluidDemo = fluidDemo;
  return result;
}

export interface AkariUiBridgeInstallOptions {
  components?: Record<string, Component>;
  plugins?: AkariHostPlugin[];
  variants?: AkariVariantMap;
  messages?: AkariMessagesOverride;
}

export function installAkariUi(
  app: App,
  router: Router,
  options: AkariUiBridgeInstallOptions = {},
): AkariUiPlugin {
  const guards = createNavigationGuardRegistry();
  routerGuardRegistries.set(router, guards);
  app.provide(AKARI_NAV_GUARDS_KEY, guards);

  const previousBeforeRouteChange = router.onBeforeRouteChange;
  router.onBeforeRouteChange = async (to: string) => {
    if (previousBeforeRouteChange) {
      const prev = await previousBeforeRouteChange(to);
      if (prev === false) return false;
    }
    return guards.run(to);
  };

  const uiPlugin = createUiPlugin({
    components: options.components,
    plugins: options.plugins,
    variants: options.variants,
    messages: options.messages,
    router,
    defaults: {
      contentSelector: `#${AKARI_CONTENT_ID}`,
      teleportTarget: "body",
      hostReady: { attribute: "data-akari-ready", event: "akari-ready" },
    },
  });

  app.use(uiPlugin);
  return uiPlugin;
}

export function provideAkariUiBridge(
  config: ComputedRef<ResolvedAkariThemeConfig>,
): void {
  const { page, site, frontmatter } = useData();
  let guards = inject(AKARI_NAV_GUARDS_KEY, null);
  if (!guards) {
    try {
      const router = useRouter();
      guards = routerGuardRegistries.get(router) ?? null;
    } catch {
      guards = null;
    }
  }

  provideUiContext(() => ({
    lang: config.value.lang,
    base: site.value?.base ?? "/",
    pagePath: page.value?.relativePath || page.value?.filePath || "",
    pageTitle: page.value?.title || "",
    pageVariants: isPlainObject(frontmatter.value?.variants)
      ? (frontmatter.value.variants as AkariVariantMap)
      : undefined,
    resolveUrl: (href) => resolveVitePressUrl(href, withBase),
    resolveMediaMeta: (src) => {
      const meta = lookupImageMeta(
        imageColors,
        src,
        page.value?.filePath,
        site.value?.base ?? "/",
      );
      if (!meta) return null;
      return {
        width: meta.width ?? undefined,
        height: meta.height ?? undefined,
        color: meta.color ?? undefined,
      };
    },
    onBeforeNavigate: (guard) => (guards ? guards.register(guard) : () => {}),
    contentSelector: `#${AKARI_CONTENT_ID}`,
    teleportTarget: "body",
    hostReady: { attribute: "data-akari-ready", event: "akari-ready" },
  }));

  provideUiVariants(() => config.value.variants);
  provideUiMessages(() => {
    const mapped = mapThemeMessagesToUiMessages(config.value.messages);
    const labels = config.value.generated.labels;
    if (labels && Object.keys(labels).length > 0) {
      const reference = mapGeneratedLabelsToReferenceMessages(labels);
      if (Object.keys(reference).length > 0) {
        return { ...mapped, reference };
      }
    }
    return mapped;
  });
  provideGpuTier({ datasetKey: "akariGpuTier" });
}
