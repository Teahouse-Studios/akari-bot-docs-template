import { describe, expect, it } from "vitest";

import { resolveAkariConfig } from "../docs/.vitepress/theme/config";
import {
  AKARI_STYLE_PRESETS,
  DEFAULT_STYLE_PRESET,
  isAkariStylePreset,
  resolveAkariStyleVariants,
} from "../docs/.vitepress/theme/presets";

describe("style presets", () => {
  it("defines all canonical presets and defaults to clean-docs", () => {
    expect(DEFAULT_STYLE_PRESET).toBe("clean-docs");
    expect(Object.keys(AKARI_STYLE_PRESETS)).toEqual([
      "clean-docs",
      "expressive",
      "editorial-blog",
    ]);
    expect(isAkariStylePreset("clean-docs")).toBe(true);
    expect(isAkariStylePreset("expressive")).toBe(true);
    expect(isAkariStylePreset("editorial-blog")).toBe(true);
    expect(isAkariStylePreset("unknown")).toBe(false);
    expect(isAkariStylePreset(null)).toBe(false);
    expect(isAkariStylePreset(undefined)).toBe(false);
  });

  it("falls back to default preset and merges overrides immutably", () => {
    const fallback = resolveAkariStyleVariants("nonexistent");
    expect(fallback.DocHint).toEqual({ type: "pill" });
    expect(fallback.LinkCard).toEqual({ type: "compact" });

    const customized = resolveAkariStyleVariants("editorial-blog", {
      DocHint: { type: "icon" },
      CalloutBox: { type: "outlined" },
    });
    expect(customized.DocHint).toEqual({ type: "icon" });
    expect(customized.CalloutBox).toEqual({ type: "outlined" });
    expect(customized.LinkCard).toEqual({ type: "post" });

    expect(AKARI_STYLE_PRESETS["editorial-blog"].DocHint).toEqual({
      type: "underline",
    });
    expect(AKARI_STYLE_PRESETS["editorial-blog"].CalloutBox).toEqual({
      type: "accent-bar",
    });
  });

  it("resolves style and variant precedence: site akari.variants > theme defaults.variants > preset defaults", () => {
    const fromPresetOnly = resolveAkariConfig(
      { akari: { style: "expressive" } },
      { title: "Docs", lang: "en-US" },
    );
    expect(fromPresetOnly.style).toBe("expressive");
    expect(fromPresetOnly.variants.LinkCard).toEqual({ type: "cover" });
    expect(fromPresetOnly.variants.DocHint).toEqual({ type: "pill" });

    const fromThemeDefaults = resolveAkariConfig(
      {},
      { title: "Docs", lang: "en-US" },
      {
        style: "editorial-blog",
        variants: {
          DocHint: { type: "icon" },
          CalloutBox: { type: "outlined" },
        },
      },
    );
    expect(fromThemeDefaults.style).toBe("editorial-blog");
    expect(fromThemeDefaults.variants.LinkCard).toEqual({ type: "post" });
    expect(fromThemeDefaults.variants.DocHint).toEqual({ type: "icon" });
    expect(fromThemeDefaults.variants.CalloutBox).toEqual({ type: "outlined" });

    const siteOverridesTheme = resolveAkariConfig(
      {
        akari: {
          style: "expressive",
          variants: {
            DocHint: { type: "pill" },
          },
        },
      },
      { title: "Docs", lang: "en-US" },
      {
        style: "editorial-blog",
        variants: {
          DocHint: { type: "icon" },
          CalloutBox: { type: "outlined" },
        },
      },
    );
    expect(siteOverridesTheme.style).toBe("expressive");
    expect(siteOverridesTheme.variants.DocHint).toEqual({ type: "pill" });
    expect(siteOverridesTheme.variants.CalloutBox).toEqual({ type: "outlined" });
    expect(siteOverridesTheme.variants.LinkCard).toEqual({ type: "cover" });
  });
});
