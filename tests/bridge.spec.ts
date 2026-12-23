import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { computed, createSSRApp, defineComponent, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { describe, expect, it, vi } from "vitest";
import type { Router } from "vitepress";

const vpBoxes = vi.hoisted(() => ({
  theme: { value: {} as Record<string, unknown> },
  site: { value: { title: "Docs", lang: "en-US", base: "/docs/" } },
  lang: { value: "en-US" },
  dir: { value: "ltr" },
  page: { value: { relativePath: "index.md", filePath: "index.md", title: "Home" } },
  frontmatter: { value: {} as Record<string, unknown> },
}));

vi.mock("virtual:akari-image-colors", () => ({
  default: {},
}));

vi.mock("vitepress/theme-without-fonts", () => ({
  default: { name: "DefaultTheme" },
}));

vi.mock("vitepress", () => ({
  inBrowser: false,
  withBase: (path: string) => `/docs${path}`,
  useData: () => ({
    theme: vpBoxes.theme,
    site: vpBoxes.site,
    lang: vpBoxes.lang,
    dir: vpBoxes.dir,
    page: vpBoxes.page,
    frontmatter: vpBoxes.frontmatter,
  }),
  useRouter: () => ({}),
  onContentUpdated: () => {},
}));

vi.mock("akari-ui-components/reading", async (importOriginal) => {
  const actual = await importOriginal<typeof import("akari-ui-components/reading")>();
  return {
    ...actual,
    TocRail: defineComponent({
      name: "MockTocRail",
      props: {
        enabled: Boolean,
        maxDepth: Number,
        overline: String,
      },
      render() {
        return h("aside", {
          class: "mock-toc-rail",
          "data-enabled": String(this.enabled),
          "data-max-depth": String(this.maxDepth),
        });
      },
    }),
    ReadingFabs: defineComponent({
      name: "MockReadingFabs",
      props: {
        showToc: Boolean,
        maxDepth: Number,
        overline: String,
        motion: String,
      },
      render() {
        return h("div", {
          class: "mock-reading-fabs",
          "data-show-toc": String(this.showToc),
          "data-max-depth": String(this.maxDepth),
        });
      },
    }),
  };
});

vi.mock("akari-ui-components/fluid", async (importOriginal) => {
  const actual = await importOriginal<typeof import("akari-ui-components/fluid")>();
  return {
    ...actual,
    FluidWall: defineComponent({
      name: "MockFluidWall",
      inheritAttrs: true,
      props: {
        height: String,
        texture: String,
        textureOpacity: Number,
        grid: Number,
      },
      render() {
        return h("div", {
          class: "akari-fluid-wall",
          "data-texture": this.texture,
        });
      },
    }),
  };
});

vi.mock("../docs/.vitepress/theme/layouts/AkariLayout.vue", () => ({
  default: defineComponent({
    name: "MockAkariLayout",
    render: () => h("div"),
  }),
}));

vi.mock("../docs/.vitepress/theme/styles/index.css", () => ({}));
vi.mock("akari-ui-components/motion/style.css", () => ({}));
vi.mock("akari-ui-components/primitives/style.css", () => ({}));
vi.mock("akari-ui-components/prose/style.css", () => ({}));
vi.mock("akari-ui-components/reference/style.css", () => ({}));
vi.mock("akari-ui-components/fluid/style.css", () => ({}));
vi.mock("akari-ui-components/review/style.css", () => ({}));
vi.mock("akari-ui-components/search/style.css", () => ({}));
vi.mock("akari-ui-components/reading/style.css", () => ({}));
vi.mock("akari-ui-components/settings/style.css", () => ({}));

import {
  useHeroBackdrops,
  useHostLayouts,
  useHostOverlays,
  useHostSettingsPanels,
  useUiContext,
  type AkariHostPlugin,
} from "akari-ui-components/core";
import {
  installAkariUi,
  mapGeneratedLabelsToReferenceMessages,
  mapThemeMessagesToUiMessages,
  provideAkariUiBridge,
  resolveVitePressUrl,
} from "../docs/.vitepress/theme/bridge/akari-ui";
import DocFabs from "../docs/.vitepress/theme/components/content/DocFabs.vue";
import DocHero from "../docs/.vitepress/theme/components/content/DocHero.vue";
import DocToc from "../docs/.vitepress/theme/components/content/DocToc.vue";
import { provideAkariConfig } from "../docs/.vitepress/theme/composables/useAkariConfig";
import { provideAkariColorScheme } from "../docs/.vitepress/theme/composables/useColorScheme";
import { provideAkariSettings } from "../docs/.vitepress/theme/composables/useSettings";
import { resolveAkariConfig } from "../docs/.vitepress/theme/config";
import { createAkariTheme } from "../docs/.vitepress/theme/index";

function makeFakeApp() {
  const provided = new Map<unknown, unknown>();
  const components = new Map<string, unknown>();
  const app = {
    provide(key: unknown, value: unknown) {
      provided.set(key, value);
      return app;
    },
    component(name: string, comp: unknown) {
      components.set(name, comp);
      return app;
    },
    use(plugin: { install?: (a: unknown) => void }) {
      plugin.install?.(app);
      return app;
    },
    _context: { provides: {} },
  };
  return { app, provided, components };
}

describe("akari-ui bridge", () => {
  it("resolves site-relative URLs through applyBase and leaves external/relative links untouched", () => {
    const applyBase = (path: string) => `/sub${path}`;
    expect(resolveVitePressUrl("/guide/intro", applyBase)).toBe("/sub/guide/intro");
    expect(resolveVitePressUrl("//cdn.example.com/a.js", applyBase)).toBe("//cdn.example.com/a.js");
    expect(resolveVitePressUrl("https://example.com", applyBase)).toBe("https://example.com");
    expect(resolveVitePressUrl("guide.md#sec", applyBase)).toBe("guide.md#sec");
    expect(resolveVitePressUrl("#heading", applyBase)).toBe("#heading");
  });

  it("maps theme DocHint and ImagePreview messages into ui messages override shape", () => {
    expect(mapThemeMessagesToUiMessages({})).toEqual({});

    const mapped = mapThemeMessagesToUiMessages({
      docHintDetail: "Details",
      docHintTip: "Hint",
      docHintRule: "Rule",
      docHintLimit: "Limit",
      docHintOpenLabel: "Open {label}",
      docHintClose: "Dismiss",
      imagePreview: "Preview {alt}",
      imagePreviewNoAlt: "Preview",
      imagePreviewOpen: "Expand",
      imagePreviewZoomIn: "Zoom +",
      imagePreviewZoomOut: "Zoom -",
      imagePreviewZoomStatus: "{percentage}",
      imagePreviewRotateLeft: "Left",
      imagePreviewRotateRight: "Right",
      imagePreviewResetView: "Reset",
      imagePreviewClose: "Close",
    });

    expect(mapped).toEqual({
      docHint: {
        detail: "Details",
        tip: "Hint",
        rule: "Rule",
        limit: "Limit",
        openLabel: "Open {label}",
        close: "Dismiss",
      },
      imagePreview: {
        preview: "Preview {alt}",
        previewNoAlt: "Preview",
        open: "Expand",
        zoomIn: "Zoom +",
        zoomOut: "Zoom -",
        zoomStatus: "{percentage}",
        rotateLeft: "Left",
        rotateRight: "Right",
        resetView: "Reset",
        close: "Close",
      },
    });
  });

  it("maps all 20 search* theme messages into result.search", () => {
    const mapped = mapThemeMessagesToUiMessages({
      searchPlaceholder: "Search docs",
      searchLabel: "Search label",
      searchShortcutLabel: "{label} ({shortcut})",
      searchClose: "Close",
      searchIntroTitle: "Intro title",
      searchIntroText: "Intro text",
      searchIntroShortcut: "Press {keys}",
      searchLoading: "Loading...",
      searchErrorTitle: "Error title",
      searchRetry: "Retry",
      searchEmptyTitle: "No results",
      searchEmptyText: "Try again",
      searchResultCountOne: "{count} result",
      searchResultCount: "{count} results",
      searchResultsLabel: "Results",
      searchResultPage: "Page",
      searchHintSelect: "Select",
      searchHintOpen: "Open",
      searchHintClose: "Close hint",
      searchFailed: "Search failed",
    });

    expect(mapped).toEqual({
      search: {
        placeholder: "Search docs",
        label: "Search label",
        shortcutLabel: "{label} ({shortcut})",
        close: "Close",
        introTitle: "Intro title",
        introText: "Intro text",
        introShortcut: "Press {keys}",
        loading: "Loading...",
        errorTitle: "Error title",
        retry: "Retry",
        emptyTitle: "No results",
        emptyText: "Try again",
        resultCountOne: "{count} result",
        resultCount: "{count} results",
        resultsLabel: "Results",
        resultPage: "Page",
        hintSelect: "Select",
        hintOpen: "Open",
        hintClose: "Close hint",
        failed: "Search failed",
      },
    });
  });

  it("maps loadingBar, reading, and all 22 settings theme messages", () => {
    const mapped = mapThemeMessagesToUiMessages({
      loadingLabel: "Loading page",
      tocOverline: "On this page",
      tocButton: "Contents",
      backToTop: "Back to top",
      pagerLabel: "Pagination",
      previousPage: "Previous",
      nextPage: "Next",
      settingsTitle: "Settings",
      settingsClose: "Close settings",
      settingsColor: "Color",
      settingsVariant: "Variant",
      settingsContrast: "Contrast",
      settingsMotion: "Motion",
      settingsDirection: "Text direction",
      settingsTextSize: "Text size",
      schemeLight: "Light",
      schemeAuto: "System",
      schemeDark: "Dark",
      schemeTime: "Time of day",
      schemeChanged: "Theme changed",
      schemeChangedFollowing: "Following {mode}",
      contrastStandard: "Default",
      contrastMedium: "Medium",
      contrastHigh: "High",
      motionStandard: "Standard",
      motionExpressive: "Expressive",
      directionAuto: "Follow language",
      directionLtr: "Left to right",
      directionRtl: "Right to left",
    });

    expect(mapped).toEqual({
      loadingBar: {
        label: "Loading page",
      },
      reading: {
        tocOverline: "On this page",
        tocButton: "Contents",
        backToTop: "Back to top",
        pagerLabel: "Pagination",
        previousPage: "Previous",
        nextPage: "Next",
      },
      settings: {
        title: "Settings",
        close: "Close settings",
        color: "Color",
        variant: "Variant",
        contrast: "Contrast",
        motion: "Motion",
        direction: "Text direction",
        textSize: "Text size",
        schemeLight: "Light",
        schemeAuto: "System",
        schemeDark: "Dark",
        schemeTime: "Time of day",
        schemeChanged: "Theme changed",
        schemeChangedFollowing: "Following {mode}",
        contrastStandard: "Default",
        contrastMedium: "Medium",
        contrastHigh: "High",
        motionStandard: "Standard",
        motionExpressive: "Expressive",
        directionAuto: "Follow language",
        directionLtr: "Left to right",
        directionRtl: "Right to left",
      },
    });
  });

  it("maps chat and fluidDemo theme messages into chat and fluidDemo namespaces", () => {
    const mapped = mapThemeMessagesToUiMessages({
      chatExample: "Chat demo",
      chatExampleReset: "Reset chat",
      chatExampleLoading: "Loading chat",
      chatExampleDeleted: "Deleted",
      chatExampleImageError: "Image failed",
      chatExampleResultsLoaded: "Loaded",
      chatExampleResetDone: "Reset done",
      chatExampleDivider: "Later",
      chatExampleViewImage: "View {alt}",
      chatExampleViewImageNoAlt: "View image",
      chatExampleViewLarge: "Large",
      chatExampleActions: "Actions",
      chatExampleDismiss: "Dismiss",
      chatExampleButton: "Run",
      fluidDemoAuto: "Auto",
      fluidDemoPresetName: "Preset",
      vineSeedLabel: "Seed",
      vineSeedApply: "Apply",
    } as Partial<import("../docs/.vitepress/theme/types").AkariMessages>);

    expect(mapped).toEqual({
      chat: {
        label: "Chat demo",
        reset: "Reset chat",
        loading: "Loading chat",
        deleted: "Deleted",
        imageError: "Image failed",
        resultsLoaded: "Loaded",
        resetDone: "Reset done",
        divider: "Later",
        viewImage: "View {alt}",
        viewImageNoAlt: "View image",
        viewLarge: "Large",
        actions: "Actions",
        dismiss: "Dismiss",
        button: "Run",
      },
      fluidDemo: {
        fluidDemoAuto: "Auto",
        fluidDemoPresetName: "Preset",
        vineSeedLabel: "Seed",
        vineSeedApply: "Apply",
      },
    });
  });

  it("maps generated labels into reference messages including schema placeholder and secret badge", () => {
    expect(mapGeneratedLabelsToReferenceMessages({})).toEqual({});

    const mapped = mapGeneratedLabelsToReferenceMessages({
      gen_field: "字段",
      gen_type: "类型",
      gen_default: "默认值",
      gen_comment: "说明",
      gen_required: "必填",
      gen_secret: "（敏感）",
      gen_placeholder: "—",
      gen_true: "True",
      gen_false: "False",
      gen_missing_config: "未找到配置表 {table} 的生成数据。",
      gen_empty_config: "该表没有配置字段。",
      gen_config_location: "文件位置",
      gen_capability: "能力",
      gen_status: "状态",
      gen_package: "包",
      gen_supported: "支持",
      gen_missing_features: "未找到适配器能力数据。",
      gen_option: "选项",
      gen_value: "取值",
      gen_flag: "开关",
      gen_arguments: "参数：",
      gen_argument_required: "必填",
      gen_argument_optional: "可选",
      gen_missing_command: "未找到命令 {command} 的生成数据。",
      gen_alias_label: "别名：",
    });

    expect(mapped).toEqual({
      schemaFieldColumn: "字段",
      schemaTypeColumn: "类型",
      schemaDefaultColumn: "默认值",
      schemaDescriptionColumn: "说明",
      cliDescriptionColumn: "说明",
      schemaRequiredTag: "必填",
      cliRequiredTag: "必填",
      schemaSecretTag: "（敏感）",
      schemaSecretBadge: "敏感",
      placeholder: "—",
      boolTrue: "True",
      boolFalse: "False",
      schemaMissing: "未找到配置表 {schema} 的生成数据。",
      schemaEmpty: "该表没有配置字段。",
      schemaLocationLabel: "文件位置",
      capabilityColumn: "能力",
      statusColumn: "状态",
      targetColumn: "包",
      supportedLabel: "支持",
      capabilityMissing: "未找到适配器能力数据。",
      cliOptionColumn: "选项",
      cliValueColumn: "取值",
      cliFlagLabel: "开关",
      cliArgumentsLabel: "参数：",
      paramRequired: "必填",
      paramOptional: "可选",
      cliMissingCommand: "未找到命令 {command} 的生成数据。",
      aliasLabel: "别名：",
    });
  });

  it("installAkariUi registers host plugin contributions and chains router.onBeforeRouteChange", async () => {
    const OverlayComp = defineComponent({ name: "TestOverlay", render: () => h("div") });
    const PanelComp = defineComponent({ name: "TestPanel", render: () => h("div") });
    const LayoutComp = defineComponent({ name: "TestLayout", render: () => h("div") });
    const BackdropComp = defineComponent({ name: "TestBackdrop", render: () => h("div") });
    const setupSpy = vi.fn();

    const plugin: AkariHostPlugin = {
      name: "test-host-plugin",
      overlays: [OverlayComp],
      settingsPanels: [PanelComp],
      layouts: { custom: LayoutComp },
      heroBackdrops: { customBackdrop: BackdropComp },
      setup: setupSpy,
    };

    const previousResults: string[] = [];
    let allowPrevious = true;
    const router = {
      onBeforeRouteChange: vi.fn(async (to: string) => {
        previousResults.push(to);
        return allowPrevious;
      }),
    } as unknown as Router;

    let guardResult: boolean | void = true;
    const guardCalls: string[] = [];
    let capturedOverlays: readonly unknown[] = [];
    let capturedPanels: readonly unknown[] = [];
    let capturedLayouts: Readonly<Record<string, unknown>> = {};
    let capturedBackdrop: unknown;

    const Consumer = defineComponent({
      setup() {
        const ui = useUiContext();
        ui.value.onBeforeNavigate((to) => {
          guardCalls.push(to);
          return guardResult;
        });
        capturedOverlays = useHostOverlays().value;
        capturedPanels = useHostSettingsPanels().value;
        capturedLayouts = useHostLayouts().value;
        capturedBackdrop = useHeroBackdrops().get("customBackdrop");
        return () => h("div");
      },
    });

    const Probe = defineComponent({
      setup() {
        const config = computed(() =>
          resolveAkariConfig({}, { title: "Docs", lang: "en-US" }),
        );
        provideAkariUiBridge(config);
        return () => h(Consumer);
      },
    });

    const app = createSSRApp(Probe);
    const uiPlugin = installAkariUi(app, router, { plugins: [plugin] });
    await renderToString(app);

    expect(setupSpy).toHaveBeenCalledTimes(1);
    expect(uiPlugin.overlays).toContain(OverlayComp);
    expect(uiPlugin.settingsPanels).toContain(PanelComp);
    expect(uiPlugin.layouts.custom).toBe(LayoutComp);
    expect(uiPlugin.heroBackdrops.get("customBackdrop")).toBe(BackdropComp);
    expect(capturedOverlays).toContain(OverlayComp);
    expect(capturedPanels).toContain(PanelComp);
    expect(capturedLayouts.custom).toBe(LayoutComp);
    expect(capturedBackdrop).toBe(BackdropComp);

    await expect(router.onBeforeRouteChange!("/first")).resolves.toBe(true);
    expect(previousResults).toEqual(["/first"]);
    expect(guardCalls).toEqual(["/first"]);

    guardResult = false;
    await expect(router.onBeforeRouteChange!("/blocked-by-guard")).resolves.toBe(false);
    expect(previousResults).toEqual(["/first", "/blocked-by-guard"]);
    expect(guardCalls).toEqual(["/first", "/blocked-by-guard"]);

    allowPrevious = false;
    guardResult = true;
    await expect(router.onBeforeRouteChange!("/blocked-by-prev")).resolves.toBe(false);
    expect(guardCalls).toEqual(["/first", "/blocked-by-guard"]);
  });

  it("createAkariTheme wires style, variants, plugins, and library + downstream components in enhanceApp", async () => {
    const CustomWidget = defineComponent({ name: "CustomWidget", render: () => h("span") });
    const OverlayComp = defineComponent({ name: "ThemeOverlay", render: () => h("div") });
    const setupSpy = vi.fn();

    const theme = createAkariTheme({
      style: "editorial-blog",
      variants: { DocHint: { type: "icon" } },
      plugins: [{ name: "theme-plugin", overlays: [OverlayComp], setup: setupSpy }],
      components: { CustomWidget },
    });

    const { app, components, provided } = makeFakeApp();
    const router = {
      onBeforeRouteChange: undefined,
    } as unknown as Router;

    await theme.enhanceApp!({
      app: app as never,
      router,
      siteData: { value: { locales: {} } } as never,
    });

    expect(setupSpy).toHaveBeenCalledTimes(1);
    expect(components.get("CustomWidget")).toBe(CustomWidget);
    expect(components.get("DocHint")).toBeDefined();
    expect(components.get("AkariImagePreview")).toBeDefined();
    expect(components.get("SearchDock")).toBeDefined();
    expect(components.get("AkariSearchDock")).toBeDefined();
    expect(components.get("AkariFluidWall")).toBeDefined();
    expect(components.get("FluidWall")).toBeDefined();
    expect(components.get("FluidWallPlayground")).toBeDefined();
    expect(components.get("VineSeedControl")).toBeDefined();
    expect(components.get("WavyDivider")).toBeDefined();
    expect(typeof router.onBeforeRouteChange).toBe("function");
    expect(provided.size).toBeGreaterThan(0);
  });

  it("globs DocsHome from ./components/content/DocsHome.vue and registers globals synchronously in enhanceApp", () => {
    const indexSource = readFileSync(
      resolve(import.meta.dirname, "../docs/.vitepress/theme/index.ts"),
      "utf8",
    );
    expect(indexSource).toContain("./components/content/DocsHome.vue");
    expect(indexSource).not.toContain("../home/DocsHome.vue");

    const theme = createAkariTheme();
    const { app, components } = makeFakeApp();
    const router = { onBeforeRouteChange: undefined } as unknown as Router;

    // Deliberately do NOT await enhanceApp: all component registrations must happen synchronously.
    void theme.enhanceApp!({
      app: app as never,
      router,
      siteData: { value: { locales: {} } } as never,
    });

    expect(components.get("DocHint")).toBeDefined();
    expect(components.get("AkariFluidWall")).toBeDefined();
    expect(components.get("SearchDock")).toBeDefined();
    expect(components.get("ChatExample")).toBeDefined();
    expect(components.get("AkariImagePreview")).toBeDefined();
  });

  it("renders FluidWall backdrop in DocHero by default and omits it when hero.backdrop is false", async () => {
    const renderHero = async (frontmatter: Record<string, unknown>) => {
      vpBoxes.theme.value = {};
      vpBoxes.frontmatter.value = frontmatter;
      vpBoxes.page.value = { relativePath: "guide.md", filePath: "guide.md", title: "Guide" };
      const Root = defineComponent({
        setup() {
          const config = provideAkariConfig();
          const settings = provideAkariSettings(config);
          provideAkariColorScheme(settings);
          provideAkariUiBridge(config);
          return () => h(defineComponent({ render: () => h(DocHero) }));
        },
      });
      return renderToString(createSSRApp(Root));
    };

    const withFluid = await renderHero({
      hero: { image: "/hero/wide.svg", alt: "Hero" },
    });
    expect(withFluid).toContain("akari-doc-hero__fluid");

    const withoutFluid = await renderHero({
      hero: { image: "/hero/wide.svg", alt: "Hero", backdrop: false },
    });
    expect(withoutFluid).not.toContain("akari-doc-hero__fluid");
  });

  it("respects frontmatter toc/outline flags and depth in DocToc and DocFabs", async () => {
    const renderWithProviders = async (
      component: typeof DocToc | typeof DocFabs,
      frontmatter: Record<string, unknown>,
    ) => {
      vpBoxes.theme.value = {};
      vpBoxes.frontmatter.value = frontmatter;
      vpBoxes.page.value = { relativePath: "guide.md", filePath: "guide.md", title: "Guide" };
      const Root = defineComponent({
        setup() {
          const config = provideAkariConfig();
          const settings = provideAkariSettings(config);
          provideAkariColorScheme(settings);
          provideAkariUiBridge(config);
          return () => h(defineComponent({ render: () => h(component) }));
        },
      });
      return renderToString(createSSRApp(Root));
    };

    const tocDefault = await renderWithProviders(DocToc, {});
    expect(tocDefault).toContain('data-enabled="true"');
    expect(tocDefault).toContain('data-max-depth="3"');

    const tocFalse = await renderWithProviders(DocToc, { toc: false });
    expect(tocFalse).toContain('data-enabled="false"');

    const tocOutlineFalse = await renderWithProviders(DocToc, { outline: false });
    expect(tocOutlineFalse).toContain('data-enabled="false"');

    const tocDeep = await renderWithProviders(DocToc, { outline: "deep" });
    expect(tocDeep).toContain('data-enabled="true"');
    expect(tocDeep).toContain('data-max-depth="6"');

    const tocRange = await renderWithProviders(DocToc, { outline: [2, 4] });
    expect(tocRange).toContain('data-enabled="true"');
    expect(tocRange).toContain('data-max-depth="4"');

    const fabsDefault = await renderWithProviders(DocFabs, {});
    expect(fabsDefault).toContain('data-show-toc="true"');
    expect(fabsDefault).toContain('data-max-depth="3"');

    const fabsTocFalse = await renderWithProviders(DocFabs, { toc: false });
    expect(fabsTocFalse).toContain('data-show-toc="false"');

    const fabsOutlineFalse = await renderWithProviders(DocFabs, { outline: false });
    expect(fabsOutlineFalse).toContain('data-show-toc="false"');

    const fabsDeep = await renderWithProviders(DocFabs, { outline: "deep" });
    expect(fabsDeep).toContain('data-show-toc="true"');
    expect(fabsDeep).toContain('data-max-depth="6"');
  });
});
