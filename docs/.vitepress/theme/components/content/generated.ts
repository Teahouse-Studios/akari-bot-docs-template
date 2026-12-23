import { computed, type ComputedRef } from "vue";
import { provideUiMessages } from "akari-ui-components/core";

import {
  useAkariConfig,
  useOptionalAkariConfig,
} from "../../composables/useAkariConfig";

/**
 * Prefix of the label keys the docs engine copies from its `[labels]`
 * section, so a site can reword the generated blocks without touching the
 * components.
 */
export const GENERATED_LABEL_PREFIX = "gen_";

/** Fills `{name}` placeholders; a name the caller did not pass stays as written. */
export function formatGeneratedLabel(
  template: string,
  params: Readonly<Record<string, string | number>> = {},
): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

export interface GeneratedLabels {
  labels: ComputedRef<Record<string, string>>;
  /** Label text for `key`, with placeholders filled in; empty when absent. */
  label: (
    key: string,
    params?: Readonly<Record<string, string | number>>,
  ) => string;
}

/**
 * Reads the labels the build wrote next to the facts. A site built without
 * them renders the tables with empty captions, which points at the build
 * output instead of hiding a mismatch behind fallback wording.
 */
export function useGeneratedLabels(): GeneratedLabels {
  const config = useAkariConfig();
  const labels = computed<Record<string, string>>(
    () => config.value.generated.labels ?? {},
  );

  function label(
    key: string,
    params?: Readonly<Record<string, string | number>>,
  ): string {
    return formatGeneratedLabel(labels.value[key] ?? "", params);
  }

  return { labels, label };
}

/**
 * Reads generated labels when mounted inside `AkariLayout`, falling back to
 * `fallback` only when rendered standalone outside the layout in unit tests.
 */
export function useOptionalGeneratedLabels(
  fallback: Readonly<Record<string, string>> = {},
): GeneratedLabels {
  const config = useOptionalAkariConfig();
  const labels = computed<Record<string, string>>(() =>
    config ? (config.value.generated.labels ?? {}) : { ...fallback },
  );

  function label(
    key: string,
    params?: Readonly<Record<string, string | number>>,
  ): string {
    return formatGeneratedLabel(labels.value[key] ?? "", params);
  }

  return { labels, label };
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

/**
 * Maps `gen_*` generated labels into the `akari-ui-components` `reference`
 * message namespace for both `AkariLayout` and standalone SSR unit tests.
 */
export function provideGeneratedReferenceMessages(
  label: GeneratedLabels["label"],
  extra?: () => Readonly<Record<string, string | undefined>>,
): void {
  provideUiMessages(() => {
    const reference: Record<string, string> = {};
    assignIfPresent(reference, "schemaFieldColumn", label("gen_field"));
    assignIfPresent(reference, "schemaTypeColumn", label("gen_type"));
    assignIfPresent(reference, "schemaDefaultColumn", label("gen_default"));
    assignIfPresent(reference, "schemaDescriptionColumn", label("gen_comment"));
    assignIfPresent(reference, "cliDescriptionColumn", label("gen_comment"));
    assignIfPresent(reference, "schemaRequiredTag", label("gen_required"));
    assignIfPresent(reference, "cliRequiredTag", label("gen_required"));

    const secret = label("gen_secret");
    if (secret.length > 0) {
      reference.schemaSecretTag = secret;
      const stripped = secret.replace(/^[（(]|[)）]$/g, "");
      if (stripped.length > 0) {
        reference.schemaSecretBadge = stripped;
      }
    }

    assignIfPresent(reference, "placeholder", label("gen_placeholder"));
    assignIfPresent(reference, "boolTrue", label("gen_true"));
    assignIfPresent(reference, "boolFalse", label("gen_false"));

    const missingConfig = label("gen_missing_config");
    if (missingConfig.length > 0) {
      reference.schemaMissing = missingConfig.replace(/\{table\}/g, "{schema}");
    }

    assignIfPresent(reference, "schemaEmpty", label("gen_empty_config"));
    assignIfPresent(reference, "schemaLocationLabel", label("gen_config_location"));
    assignIfPresent(reference, "capabilityColumn", label("gen_capability"));
    assignIfPresent(reference, "statusColumn", label("gen_status"));
    assignIfPresent(reference, "targetColumn", label("gen_package"));
    assignIfPresent(reference, "supportedLabel", label("gen_supported"));
    assignIfPresent(reference, "capabilityMissing", label("gen_missing_features"));
    assignIfPresent(reference, "cliOptionColumn", label("gen_option"));
    assignIfPresent(reference, "cliValueColumn", label("gen_value"));
    assignIfPresent(reference, "cliFlagLabel", label("gen_flag"));
    assignIfPresent(reference, "cliArgumentsLabel", label("gen_arguments"));
    assignIfPresent(reference, "paramRequired", label("gen_argument_required"));
    assignIfPresent(reference, "paramOptional", label("gen_argument_optional"));
    assignIfPresent(reference, "cliMissingCommand", label("gen_missing_command"));
    assignIfPresent(reference, "aliasLabel", label("gen_alias_label"));

    if (extra) {
      for (const [key, value] of Object.entries(extra())) {
        assignIfPresent(reference, key, value);
      }
    }

    const result: Record<string, Record<string, string>> = {};
    if (Object.keys(reference).length > 0) result.reference = reference;
    return result;
  });
}

/** Label key that names one capability, e.g. `support_image` → `gen_feature_image`. */
export function featureLabelKey(feature: string): string {
  const name = feature.startsWith("support_")
    ? feature.slice("support_".length)
    : feature;
  return `${GENERATED_LABEL_PREFIX}feature_${name}`;
}

/** Readable name for a capability the labels do not cover. */
export function featureName(feature: string): string {
  return feature.startsWith("support_")
    ? feature.slice("support_".length)
    : feature;
}
