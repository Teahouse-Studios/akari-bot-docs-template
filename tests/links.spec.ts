import { describe, expect, it } from "vitest";

import { isPagePath, resolveSamePageHash } from "../docs/.vitepress/theme/links";

describe("isPagePath", () => {
  it("treats .html files and extensionless paths as pages", () => {
    expect(isPagePath("/zh-CN/getting-started/installation.html")).toBe(true);
    expect(isPagePath("/getting-started/installation")).toBe(true);
    expect(isPagePath("/zh-CN/")).toBe(true);
    expect(isPagePath("/")).toBe(true);
    expect(isPagePath("/page.HTM")).toBe(true);
  });

  it("leaves files to the browser", () => {
    expect(isPagePath("/hero/akari.svg")).toBe(false);
    expect(isPagePath("/files/guide.pdf")).toBe(false);
    expect(isPagePath("/assets/app.js")).toBe(false);
  });

  it("only looks at the last segment", () => {
    expect(isPagePath("/v1.2/guide")).toBe(true);
    expect(isPagePath("/v1.2/guide.html")).toBe(true);
  });
});

describe("resolveSamePageHash", () => {
  const base = "https://docs.example/module-wiki/";

  it("matches hash links on the same normalized page", () => {
    expect(resolveSamePageHash(base, "#wiki-1")).toBe("#wiki-1");
    expect(resolveSamePageHash(base, "/module-wiki/#wiki-1")).toBe("#wiki-1");
    expect(resolveSamePageHash("https://docs.example/module-wiki/index.html", "/module-wiki/#wiki-1")).toBe(
      "#wiki-1",
    );
    expect(
      resolveSamePageHash("https://docs.example/adapter-milky/config", "/adapter-milky/config.html#sec"),
    ).toBe("#sec");
  });

  it("returns null for cross-page links, empty hashes, query changes, and text fragments", () => {
    expect(resolveSamePageHash(base, "/module-dice/#roll")).toBeNull();
    expect(resolveSamePageHash(base, "/module-wiki/")).toBeNull();
    expect(resolveSamePageHash(base, "/module-wiki/?tab=1#wiki-1")).toBeNull();
    expect(resolveSamePageHash(base, "#:~:text=wiki")).toBeNull();
  });
});
