import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { createSSRApp, defineComponent, h, type VNode } from "vue";
import { renderToString } from "vue/server-renderer";
import { beforeEach, describe, expect, it, vi } from "vitest";

const boxes = vi.hoisted(() => ({
  theme: { value: {} as Record<string, unknown> },
  site: { value: { title: "Docs", lang: "zh-CN", base: "/docs/" } },
  lang: { value: "zh-CN" },
  page: { value: { relativePath: "guide.md", filePath: "guide.md", title: "Guide" } },
  frontmatter: { value: {} as Record<string, unknown> },
}));

vi.mock("virtual:akari-image-colors", () => ({
  default: {},
}));

vi.mock("vitepress", () => ({
  useData: () => ({
    theme: boxes.theme,
    site: boxes.site,
    lang: boxes.lang,
    page: boxes.page,
    frontmatter: boxes.frontmatter,
  }),
  withBase: (path: string) => `/docs${path}`,
  useRouter: () => ({}),
}));

import { DocHint } from "akari-ui-components/primitives";
import { provideAkariUiBridge } from "../docs/.vitepress/theme/bridge/akari-ui";
import { provideAkariConfig } from "../docs/.vitepress/theme/composables/useAkariConfig";

const require = createRequire(import.meta.url);

function renderDocHint(
  props: Record<string, unknown>,
  options?: {
    slot?: () => VNode | string | Array<VNode | string>;
    useChinese?: boolean;
    theme?: Record<string, unknown>;
    frontmatter?: Record<string, unknown>;
  },
): Promise<string> {
  boxes.lang.value = options?.useChinese ? "zh-CN" : "en-US";
  boxes.site.value = { title: "Docs", lang: boxes.lang.value, base: "/docs/" };
  boxes.theme.value = options?.theme ?? {};
  boxes.frontmatter.value = options?.frontmatter ?? {};

  const Root = defineComponent({
    setup() {
      const config = provideAkariConfig();
      provideAkariUiBridge(config);
      return () =>
        h("p", [h(DocHint, props, options?.slot ? { default: options.slot } : undefined)]);
    },
  });
  const app = createSSRApp(Root);
  app.component(
    "m3e-icon",
    defineComponent({
      props: { name: { type: String, default: "" } },
      setup(iconProps) {
        return () => h("m3e-icon", { class: "m3e-icon", name: iconProps.name });
      },
    }),
  );
  app.component(
    "m3e-rich-tooltip",
    defineComponent({
      props: {
        id: { type: String, default: "" },
        for: { type: String, default: "" },
        position: { type: String, default: "above" },
      },
      setup(tooltipProps, { slots }) {
        return () =>
          h(
            "m3e-rich-tooltip",
            {
              id: tooltipProps.id,
              for: tooltipProps.for,
              position: tooltipProps.position,
            },
            [slots.subhead?.(), slots.default?.()],
          );
      },
    }),
  );
  return renderToString(app);
}

describe("DocHint (akari-ui-components/primitives)", () => {
  beforeEach(() => {
    boxes.theme.value = {};
    boxes.frontmatter.value = {};
  });

  it("仅渲染短语级 HTML 元素且不含关闭按钮，可安全嵌入 <p> 中", async () => {
    const html = await renderDocHint({
      label: "冷却说明",
      title: "触发间隔",
      text: "同一用户每 `30` 秒可触发一次。",
      kind: "limit",
    });
    expect(html.startsWith("<p>")).toBe(true);
    expect(html.endsWith("</p>")).toBe(true);
    const innerHtml = html.slice(3, -4);
    expect(innerHtml).not.toMatch(/<(?:div|p|section|aside|ul|ol|h[1-6])\b/i);
    expect(html).toContain('<span class="doc-hint doc-hint--limit doc-hint--type-pill"');
    expect(html).toContain('data-type="pill"');
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('class="doc-hint__expand"');
    expect(html).toContain('class="doc-hint__expand-inner"');
    expect(html).toContain('name="keyboard_arrow_down"');
    expect(html).toContain('name="error"');
    expect(html).not.toContain("doc-hint__close-btn");
    expect(html).not.toContain("m3e-rich-tooltip-action");
    expect(html).not.toContain("doc-hint-sheet");
  });

  it("按 kind 提供默认中文标签与语义图标", async () => {
    const cases: Array<[string, string, string]> = [
      ["detail", "细节", "info"],
      ["tip", "提示", "lightbulb"],
      ["rule", "规则", "rule"],
      ["limit", "限制", "error"],
    ];
    for (const [kind, label, icon] of cases) {
      const html = await renderDocHint({ kind, text: "示例说明" }, { useChinese: true });
      expect(html).toContain(`doc-hint--${kind}`);
      expect(html).toContain(`<span class="doc-hint__label"`);
      expect(html).toContain(`>${label}</span>`);
      expect(html).toContain(`name="${icon}"`);
      expect(html).toContain(`aria-label="查看说明：${label}"`);
    }
  });

  it("安全渲染 text 中的行内代码并转义原始 HTML", async () => {
    const html = await renderDocHint({
      text: "执行 `~help` 后查看 `<script>alert(1)</script>`，以及未闭合反引号 `abc",
    });
    expect(html).toMatch(/<code class="doc-hint__code"[^>]*>~help<\/code>/);
    expect(html).toMatch(
      /<code class="doc-hint__code"[^>]*>&lt;script&gt;alert\(1\)&lt;\/script&gt;<\/code>/,
    );
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("`abc");
  });

  it("忽略空反引号并支持连续行内代码片段", async () => {
    const html = await renderDocHint({
      text: "空````，连续`a``b`。",
    });
    expect(html).toMatch(/<code class="doc-hint__code"[^>]*>a<\/code>/);
    expect(html).toMatch(/<code class="doc-hint__code"[^>]*>b<\/code>/);
  });

  it("解析多行段落、内嵌 Markdown 链接与链接内行内代码", async () => {
    const html = (
      await renderDocHint({
        text: "第一条规则。\n详见 [`CFGManager.repair_i18n_comments()`](/core/api/cfgmanager#cfgmanager-repair-i18n-comments) 或 [说明页](guide.md#sec) 与 [外链](https://example.com)。\n[不安全](javascript:alert(1))",
      })
    ).replace(/<!--[\s\S]*?-->/g, "");
    const paras = html.match(/class="doc-hint__para"/g);
    expect(paras).toHaveLength(3);
    expect(html).toContain('href="/docs/core/api/cfgmanager#cfgmanager-repair-i18n-comments"');
    expect(html).toContain("CFGManager.repair_i18n_comments()");
    expect(html).toContain('href="guide#sec"');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('target="_blank"');
    expect(html).not.toContain('href="javascript:');
    expect(html).toContain("不安全");
  });

  it("将 index.md 链接归一为目录地址并保留未闭合方括号文本", async () => {
    const html = await renderDocHint({
      text: "参见 [首页](/guide/index.md#top) 与 [可选] 参数。",
    });
    expect(html).toContain('href="/docs/guide/#top"');
    expect(html).toContain("[可选] 参数。");
  });

  it("支持字面量 \\n 与真实换行分段，并保留反引号内的 \\n", async () => {
    const literalHtml = (
      await renderDocHint({
        text: "第一段。\\n\\n第二段。\\n",
      })
    ).replace(/<!--[\s\S]*?-->/g, "");
    expect(literalHtml.match(/class="doc-hint__para"/g)).toHaveLength(2);
    expect(literalHtml).toContain("第一段。");
    expect(literalHtml).toContain("第二段。");

    const mixedHtml = (
      await renderDocHint({
        text: "使用 `\\n` 换行。\r\n第二段。\\n第三段。",
      })
    ).replace(/<!--[\s\S]*?-->/g, "");
    expect(mixedHtml.match(/class="doc-hint__para"/g)).toHaveLength(3);
    expect(mixedHtml).toMatch(/<code class="doc-hint__code"[^>]*>\\n<\/code>/);
    expect(mixedHtml).toContain("第二段。");
    expect(mixedHtml).toContain("第三段。");
  });

  it("支持 title subhead、position 与自定义默认插槽", async () => {
    const html = await renderDocHint(
      {
        title: "模式回退",
        kind: "rule",
        position: "below-after",
        text: "默认使用 `button`。",
      },
      {
        useChinese: true,
        slot: () => h("a", { href: "/guide/" }, "查看文档"),
      },
    );
    expect(html).toContain('position="below-after"');
    expect(html).toContain("模式回退");
    expect(html).toContain('<a href="/guide/">查看文档</a>');
    expect(html).toContain("doc-hint__slot");
    expect(html).not.toContain("doc-hint__close-btn");
  });

  it("通过 editorial-blog 预设经由 provideAkariUiBridge 将 DocHint 切换为 underline", async () => {
    const html = await renderDocHint(
      { kind: "detail", text: "Editorial note" },
      { theme: { akari: { style: "editorial-blog" } } },
    );
    expect(html).toContain('data-type="underline"');
    expect(html).toContain("doc-hint--type-underline");
  });

  it("为触发器与弹层生成匹配且唯一的 ID 与 aria 属性", async () => {
    const html = await renderDocHint({ label: "说明", text: "内容" });
    const triggerId = /id="(doc-hint-trigger-[^"]+)"/.exec(html)?.[1];
    const panelId = /id="(doc-hint-panel-[^"]+)"/.exec(html)?.[1];
    expect(triggerId).toBeTruthy();
    expect(panelId).toBeTruthy();
    expect(html).toContain(`for="${triggerId}"`);
    expect(html).toContain(`aria-controls="${panelId}"`);
    expect(html).toContain(`aria-describedby="${panelId}"`);
  });

  it("未提供 label 时在英文默认配置下使用英文标签", async () => {
    const html = await renderDocHint({ kind: "tip", text: "Tip body" });
    expect(html).toContain(">Tip</span>");
    expect(html).toContain('aria-label="View note: Tip"');
  });

  it("同一页面渲染多个实例时生成的 ID 互不重复", async () => {
    const Root = defineComponent({
      setup() {
        const config = provideAkariConfig();
        provideAkariUiBridge(config);
        return () =>
          h("p", [
            h(DocHint, { label: "一", text: "第一条" }),
            h(DocHint, { label: "二", text: "第二条" }),
          ]);
      },
    });
    const app = createSSRApp(Root);
    app.component("m3e-icon", defineComponent({ props: { name: String }, setup: () => () => h("span") }));
    app.component("m3e-rich-tooltip", defineComponent({ setup: (_, { slots }) => () => h("span", slots.default?.()) }));
    const html = await renderToString(app);
    const ids = [...html.matchAll(/id="(doc-hint-trigger-[^"]+)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });

  it("样式隔离祖先容器的 nowrap 与排版属性，防止弹层文本溢出", () => {
    const cssPath = require.resolve("akari-ui-components/primitives/style.css");
    const css = readFileSync(cssPath, "utf-8");
    const tooltipBlock = /\.doc-hint__tooltip(?:\[data-v-[^\]]+\])?\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    const titleBlock = /\.doc-hint__title(?:\[data-v-[^\]]+\])?\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    const bodyBlock = /\.doc-hint__body(?:\[data-v-[^\]]+\])?\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(tooltipBlock).toMatch(/white-space:\s*normal/);
    expect(tooltipBlock).toMatch(/text-align:\s*start/);
    expect(tooltipBlock).toMatch(/--m3e-rich-tooltip-supporting-text-font-weight:\s*400/);
    expect(titleBlock).toMatch(/white-space:\s*normal/);
    expect(bodyBlock).toMatch(/white-space:\s*normal/);
    expect(bodyBlock).toMatch(/text-align:\s*start/);
  });
});
