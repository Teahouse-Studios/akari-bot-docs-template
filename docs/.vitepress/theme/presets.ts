import { mergeVariantMaps, type AkariVariantMap } from "akari-ui-components/core";
import type { AkariStylePresetName } from "./types";

export const DEFAULT_STYLE_PRESET: AkariStylePresetName = "clean-docs";

export const AKARI_STYLE_PRESETS: Readonly<
  Record<AkariStylePresetName, AkariVariantMap>
> = {
  "clean-docs": {
    DocHint: { type: "pill" },
    ImagePreview: { type: "tinted" },
    CalloutBox: { type: "tonal" },
    LinkCard: { type: "compact" },
    ChatTranscript: { type: "im" },
    AliasBar: { type: "inline" },
    FactLine: { type: "subtle" },
    InlineTagList: { type: "conjunction" },
    EntityMeta: { type: "card" },
    CommandSpec: { type: "card" },
    CliOptionsTable: { type: "table" },
    ConfigSchemaTable: { type: "table" },
    CapabilityMatrix: { type: "auto" },
    ApiCatalog: { type: "detailed" },
    DependencyList: { type: "auto" },
    WavyDivider: { type: "wavy" },
    TocRail: { type: "indicator" },
    PagePager: { type: "cards" },
    PageHero: { type: "split" },
  },
  expressive: {
    DocHint: { type: "pill" },
    ImagePreview: { type: "tinted" },
    CalloutBox: { type: "tonal" },
    LinkCard: { type: "cover" },
    ChatTranscript: { type: "im" },
    AliasBar: { type: "pills" },
    FactLine: { type: "tinted" },
    InlineTagList: { type: "chips" },
    EntityMeta: { type: "card" },
    CommandSpec: { type: "card" },
    CliOptionsTable: { type: "table" },
    ConfigSchemaTable: { type: "cards" },
    CapabilityMatrix: { type: "auto" },
    ApiCatalog: { type: "detailed" },
    DependencyList: { type: "collapsible" },
    WavyDivider: { type: "wavy" },
    TocRail: { type: "indicator" },
    PagePager: { type: "cards" },
    PageHero: { type: "split" },
  },
  "editorial-blog": {
    DocHint: { type: "underline" },
    ImagePreview: { type: "neutral" },
    CalloutBox: { type: "accent-bar" },
    LinkCard: { type: "post" },
    ChatTranscript: { type: "minimal" },
    AliasBar: { type: "inline" },
    FactLine: { type: "subtle" },
    InlineTagList: { type: "conjunction" },
    EntityMeta: { type: "inline" },
    CommandSpec: { type: "inline" },
    CliOptionsTable: { type: "list" },
    ConfigSchemaTable: { type: "cards" },
    CapabilityMatrix: { type: "single" },
    ApiCatalog: { type: "compact" },
    DependencyList: { type: "pills" },
    WavyDivider: { type: "hairline" },
    TocRail: { type: "minimal" },
    PagePager: { type: "minimal" },
    PageHero: { type: "banner" },
  },
};

export function isAkariStylePreset(
  value: unknown,
): value is AkariStylePresetName {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(AKARI_STYLE_PRESETS, value)
  );
}

export function resolveAkariStyleVariants(
  preset?: AkariStylePresetName | string,
  overrides?: AkariVariantMap,
): AkariVariantMap {
  const key = isAkariStylePreset(preset) ? preset : DEFAULT_STYLE_PRESET;
  return mergeVariantMaps(AKARI_STYLE_PRESETS[key], overrides);
}
