import type {
  AkariHostPlugin,
  AkariMessagesOverride,
  AkariVariantMap,
} from "akari-ui-components/core";
import {
  createFluidPlugin,
  FluidWall,
  FluidWallPlayground,
  VineSeedControl,
} from "akari-ui-components/fluid";
import "akari-ui-components/fluid/style.css";
import "akari-ui-components/motion/style.css";
import {
  DocHint,
  ImagePreview,
  WavyDivider,
} from "akari-ui-components/primitives";
import "akari-ui-components/primitives/style.css";
import { preloadChatMarkdown } from "akari-ui-components/prose";
import "akari-ui-components/prose/style.css";
import "akari-ui-components/reading/style.css";
import "akari-ui-components/reference/style.css";
import { createReviewPlugin } from "akari-ui-components/review";
import "akari-ui-components/review/style.css";
import { SearchDock } from "akari-ui-components/search";
import "akari-ui-components/search/style.css";
import "akari-ui-components/settings/style.css";
import { inBrowser, type Theme } from "vitepress";
import DefaultTheme from "vitepress/theme-without-fonts";
import type { Component } from "vue";

import {
  installAkariUi,
  mapGeneratedLabelsToReferenceMessages,
  mapThemeMessagesToUiMessages,
  provideAkariUiBridge,
  resolveVitePressUrl,
} from "./bridge/akari-ui";
import AdapterCapabilities from "./components/content/AdapterCapabilities.vue";
import ApiCatalog from "./components/content/ApiCatalog.vue";
import ChatExample from "./components/content/ChatExample.vue";
import CliCommandOptions from "./components/content/CliCommandOptions.vue";
import CommandUsage from "./components/content/CommandUsage.vue";
import ModuleAlias from "./components/content/ModuleAlias.vue";
import ModuleConfigFields from "./components/content/ModuleConfigFields.vue";
import ModuleData from "./components/content/ModuleData.vue";
import ModuleFactLine from "./components/content/ModuleFactLine.vue";
import ModuleMeta from "./components/content/ModuleMeta.vue";
import NoticeBox from "./components/content/NoticeBox.vue";
import PackageDependencies from "./components/content/PackageDependencies.vue";
import PixelPreview from "./components/content/PixelPreview.vue";
import SupportedLanguages from "./components/content/SupportedLanguages.vue";
import WikiCard from "./components/content/WikiCard.vue";
import { provideAkariThemeDefaults } from "./composables/useAkariConfig";
import { provideAkariSiteData } from "./composables/useLocales";
import { AKARI_CONTENT_ID } from "./constants";
import { getAkariGpuTier, hasAkariGpu } from "./gpu-tier";
import Layout from "./layouts/AkariLayout.vue";
import { routeComponentLinks, smoothScrollAnchors } from "./links";
import {
  AKARI_STYLE_PRESETS,
  DEFAULT_STYLE_PRESET,
  isAkariStylePreset,
  resolveAkariStyleVariants,
} from "./presets";
import "./styles/index.css";
import type { AkariStylePresetName } from "./types";

const homeModules = import.meta.glob<{ default: Component }>(
  "./components/content/DocsHome.vue",
  { eager: true },
);
const DocsHome = Object.values(homeModules)[0]?.default;

if (import.meta.env.SSR) {
  void preloadChatMarkdown();
}

if (!import.meta.env.SSR) {
  void import("./m3e").then(() => {
    document.documentElement.dataset.akariReady = "";
    window.dispatchEvent(new Event("akari-ready"));
  });
}

function mergeHostPlugins(
  defaults: AkariHostPlugin[],
  overrides: AkariHostPlugin[] = [],
): AkariHostPlugin[] {
  const byName = new Map<string, AkariHostPlugin>();
  for (const plugin of defaults) {
    byName.set(plugin.name, plugin);
  }
  for (const plugin of overrides) {
    byName.set(plugin.name, plugin);
  }
  return [...byName.values()];
}

export interface AkariThemeOptions {
  style?: AkariStylePresetName;
  variants?: AkariVariantMap;
  messages?: AkariMessagesOverride;
  plugins?: AkariHostPlugin[];
  components?: Record<string, Component>;
  enhanceApp?: Theme["enhanceApp"];
}

export function createAkariTheme(options: AkariThemeOptions = {}): Theme {
  return {
    extends: DefaultTheme,
    Layout,
    async enhanceApp(ctx) {
      const { app, router, siteData } = ctx;
      provideAkariSiteData(app, siteData);
      if (options.style !== undefined || options.variants !== undefined) {
        provideAkariThemeDefaults(app, {
          style: options.style,
          variants: options.variants,
        });
      }
      const plugins = mergeHostPlugins(
        [
          createFluidPlugin({ globalComponents: true }),
          createReviewPlugin({ contentSelector: `#${AKARI_CONTENT_ID}` }),
        ],
        options.plugins,
      );
      installAkariUi(app, router, {
        components: options.components,
        plugins,
        variants: options.variants,
        messages: options.messages,
      });

      // Library global components
      app.component("DocHint", DocHint);
      app.component("AkariImagePreview", ImagePreview);
      app.component("SearchDock", SearchDock);
      app.component("AkariSearchDock", SearchDock);
      app.component("AkariFluidWall", FluidWall);
      app.component("FluidWall", FluidWall);
      app.component("FluidWallPlayground", FluidWallPlayground);
      app.component("VineSeedControl", VineSeedControl);
      app.component("WavyDivider", WavyDivider);

      // Downstream content components
      app.component("PixelPreview", PixelPreview);
      app.component("NoticeBox", NoticeBox);
      app.component("WikiCard", WikiCard);
      app.component("ChatExample", ChatExample);
      app.component("ModuleAlias", ModuleAlias);
      app.component("ModuleFactLine", ModuleFactLine);
      app.component("ModuleData", ModuleData);
      app.component("SupportedLanguages", SupportedLanguages);
      app.component("ModuleMeta", ModuleMeta);
      app.component("CommandUsage", CommandUsage);
      app.component("CliCommandOptions", CliCommandOptions);
      app.component("ModuleConfigFields", ModuleConfigFields);
      app.component("AdapterCapabilities", AdapterCapabilities);
      app.component("ApiCatalog", ApiCatalog);
      app.component("PackageDependencies", PackageDependencies);
      if (DocsHome) app.component("DocsHome", DocsHome);

      if (inBrowser) {
        // Publish the tier on <html> before the first scroll; CSS uses it to
        // choose the GPU topbar transition over the cheaper surface mask.
        void getAkariGpuTier();
        routeComponentLinks(router);
        smoothScrollAnchors(router);
      }
      if (import.meta.env.SSR) {
        await preloadChatMarkdown();
      }
      await options.enhanceApp?.(ctx);
    },
  } satisfies Theme;
}

export default createAkariTheme();

export {
  AdapterCapabilities,
  ApiCatalog,
  ChatExample,
  CliCommandOptions,
  CommandUsage,
  DocHint,
  FluidWall,
  FluidWall as AkariFluidWall,
  FluidWallPlayground,
  ImagePreview,
  ImagePreview as AkariImagePreview,
  ModuleAlias,
  ModuleConfigFields,
  ModuleData,
  ModuleFactLine,
  ModuleMeta,
  NoticeBox,
  PackageDependencies,
  PixelPreview,
  SearchDock,
  SupportedLanguages,
  VineSeedControl,
  WavyDivider,
  WikiCard,
};
export * from "./types";
export { defineAkariConfig, defineAkariThemeConfig } from "./config";
export { defineAkariLanguage } from "./define";
export { AKARI_LANGUAGES, resolveLanguage } from "./i18n";
export {
  AKARI_CONTENT_ID,
  AKARI_SETTINGS_ID,
  AKARI_SIDEBAR_ID,
} from "./constants";
export {
  provideAkariComponents,
  useAkariConfig,
  useOptionalAkariConfig,
} from "./composables/useAkariConfig";
export { useAkariColorScheme } from "./composables/useColorScheme";
export { useAkariI18n } from "./composables/useI18n";
export { useAkariLocales } from "./composables/useLocales";
export type { AkariLocaleOption } from "./composables/useLocales";
export * from "./image-preview";
export { useAkariSettings } from "./composables/useSettings";
export { useSidebar } from "./composables/useSidebar";
export { registerSearchBackend } from "./search/registry";
export { useAkariSearch } from "./search/useSearch";
export type { AkariSearchTriggerRole } from "./search/useSearch";
export { useAkariSearchDock } from "./search/useSearchDock";
export type { AkariSearchDockApi } from "./search/useSearchDock";
export type {
  AkariSearchBackend,
  AkariSearchHandler,
} from "./search/types";
export {
  AKARI_STYLE_PRESETS,
  DEFAULT_STYLE_PRESET,
  getAkariGpuTier,
  hasAkariGpu,
  installAkariUi,
  isAkariStylePreset,
  mapGeneratedLabelsToReferenceMessages,
  mapThemeMessagesToUiMessages,
  provideAkariUiBridge,
  resolveAkariStyleVariants,
  resolveVitePressUrl,
};
export {
  registerHeroBackdrop,
  useHeroBackdrops,
  useHostLayouts,
  useHostOverlays,
  useHostRegistry,
  useHostSettingsPanels,
  type AkariHostPlugin,
  type AkariVariantMap,
} from "akari-ui-components/core";
