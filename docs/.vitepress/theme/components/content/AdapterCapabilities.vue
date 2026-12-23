<script setup lang="ts">
import { computed } from "vue";
import {
  CapabilityMatrix,
  type FieldHintInput,
  type ReferenceCapabilityTarget,
} from "akari-ui-components/reference";

import { useAkariConfig } from "../../composables/useAkariConfig";
import {
  GENERATED_LABEL_PREFIX,
  featureLabelKey,
  featureName,
  provideGeneratedReferenceMessages,
  useGeneratedLabels,
} from "./generated";

const props = defineProps<{
  adapter?: string;
  notes?: Record<string, FieldHintInput>;
  hints?: FieldHintInput[];
}>();

const config = useAkariConfig();
const { labels, label } = useGeneratedLabels();

provideGeneratedReferenceMessages(label, () => ({
  capabilityColumn: label("gen_capability"),
  statusColumn: label("gen_status"),
  targetColumn: label("gen_package"),
  supportedLabel: label("gen_supported"),
  capabilityMissing: label("gen_missing_features"),
}));

const targets = computed<ReferenceCapabilityTarget[]>(() => {
  const packages = config.value.generated.packages ?? {};
  const list: ReferenceCapabilityTarget[] = [];
  for (const [key, entry] of Object.entries(packages)) {
    const features = entry?.facts?.features;
    if (!features || typeof features !== "object") continue;
    if (!Object.keys(features).length) continue;
    list.push({ key, features });
  }
  return list.sort((a, b) => a.key.localeCompare(b.key));
});

const allFeatureKeys = computed<Set<string>>(() => {
  const seen = new Set<string>();
  for (const target of targets.value) {
    for (const key of Object.keys(target.features)) {
      seen.add(key);
    }
  }
  return seen;
});

/** Ordered by `gen_feature_*` appearance in `labels` so matrix columns keep site order. */
const featureLabels = computed<Record<string, string>>(() => {
  const ordered: Record<string, string> = {};
  const keys = allFeatureKeys.value;
  const prefix = `${GENERATED_LABEL_PREFIX}feature_`;

  for (const labelKey of Object.keys(labels.value)) {
    if (!labelKey.startsWith(prefix)) continue;
    const suffix = labelKey.slice(prefix.length);
    const supportKey = `support_${suffix}`;
    if (keys.has(supportKey)) {
      ordered[supportKey] = label(labelKey) || suffix;
    } else if (keys.has(suffix)) {
      ordered[suffix] = label(labelKey) || suffix;
    }
  }

  for (const featureKey of keys) {
    if (!Object.hasOwn(ordered, featureKey)) {
      ordered[featureKey] =
        label(featureLabelKey(featureKey)) || featureName(featureKey);
    }
  }

  return ordered;
});

/** Expand short note keys (e.g. `audio`) to their full feature key (`support_audio`). */
const normalizedNotes = computed<Record<string, FieldHintInput> | undefined>(
  () => {
    const input = props.notes;
    if (!input) return undefined;
    const keys = allFeatureKeys.value;
    const resolved: Record<string, FieldHintInput> = { ...input };
    for (const [key, value] of Object.entries(input)) {
      if (keys.has(key)) continue;
      const supportKey = `support_${key}`;
      if (keys.has(supportKey) && !Object.hasOwn(resolved, supportKey)) {
        resolved[supportKey] = value;
      }
    }
    return resolved;
  },
);
</script>

<template>
  <CapabilityMatrix
    :target="props.adapter"
    :targets="targets"
    :feature-labels="featureLabels"
    :notes="normalizedNotes"
    :hints="props.hints"
  />
</template>
