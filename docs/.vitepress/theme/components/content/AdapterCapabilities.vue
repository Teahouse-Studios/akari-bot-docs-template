<script setup lang="ts">
import { computed } from "vue";

import { useAkariConfig } from "../../composables/useAkariConfig";
import DocHint from "./DocHint.vue";
import {
  GENERATED_LABEL_PREFIX,
  featureLabelKey,
  featureName,
  useGeneratedLabels,
} from "./generated";

type HintKind = "detail" | "tip" | "rule" | "limit";
interface CapabilityHint {
  label?: string;
  kind?: HintKind;
  text: string;
}
type CapabilityNoteInput = string | CapabilityHint;

const props = defineProps<{
  adapter?: string;
  notes?: Record<string, CapabilityNoteInput>;
  hints?: CapabilityNoteInput[];
}>();

function normalizeHint(input?: CapabilityNoteInput): CapabilityHint | undefined {
  if (!input) return undefined;
  if (typeof input === "string") {
    const text = input.trim();
    return text ? { kind: "detail", text } : undefined;
  }
  const text = input.text?.trim() ?? "";
  if (!text) return undefined;
  return {
    label: input.label,
    kind: input.kind ?? "detail",
    text,
  };
}

function noteFor(featureKey: string): CapabilityHint | undefined {
  const notes = props.notes;
  if (!notes) return undefined;
  return normalizeHint(notes[featureKey] ?? notes[featureName(featureKey)]);
}

const tableHints = computed<CapabilityHint[]>(() =>
  (props.hints ?? [])
    .map(normalizeHint)
    .filter((item): item is CapabilityHint => Boolean(item)),
);

const config = useAkariConfig();
const { labels, label } = useGeneratedLabels();

interface AdapterRow {
  key: string;
  features: Record<string, boolean>;
}

const adapters = computed<AdapterRow[]>(() => {
  const packages = config.value.generated.packages ?? {};
  const rows: AdapterRow[] = [];
  for (const [key, entry] of Object.entries(packages)) {
    const features = entry?.facts?.features;
    if (!features || typeof features !== "object") continue;
    if (!Object.keys(features).length) continue;
    rows.push({ key, features });
  }
  return rows.sort((a, b) => a.key.localeCompare(b.key));
});

const selectedKey = computed(() => props.adapter?.trim() ?? "");

function matchesAdapter(key: string, name: string): boolean {
  return (
    key === name ||
    key.endsWith(`.${name}`) ||
    key.endsWith(`/${name}`) ||
    key.endsWith(`-${name}`)
  );
}

/** One row for a single adapter page, every row for the matrix. */
const rows = computed<AdapterRow[]>(() => {
  if (!selectedKey.value) return adapters.value;
  const row = adapters.value.find((item) =>
    matchesAdapter(item.key, selectedKey.value),
  );
  return row ? [row] : [];
});

const single = computed<AdapterRow | undefined>(() =>
  selectedKey.value ? rows.value[0] : undefined,
);

/** Position the labels give a capability, so columns keep the site's order. */
const labelRank = computed<Record<string, number>>(() => {
  const rank: Record<string, number> = {};
  let index = 0;
  for (const key of Object.keys(labels.value)) {
    if (!key.startsWith(`${GENERATED_LABEL_PREFIX}feature_`)) continue;
    rank[key] = index;
    index += 1;
  }
  return rank;
});

const capabilities = computed<string[]>(() => {
  const seen = new Set<string>();
  for (const row of rows.value) {
    for (const key of Object.keys(row.features)) seen.add(key);
  }
  return [...seen].sort((a, b) => {
    const left = labelRank.value[featureLabelKey(a)] ?? Number.MAX_SAFE_INTEGER;
    const right = labelRank.value[featureLabelKey(b)] ?? Number.MAX_SAFE_INTEGER;
    return left === right ? a.localeCompare(b) : left - right;
  });
});

function capabilityName(key: string): string {
  return label(featureLabelKey(key)) || featureName(key);
}

function statusOf(row: AdapterRow, key: string): string {
  return row.features[key] === true
    ? label("gen_supported")
    : label("gen_placeholder");
}

/** Columns of the single-adapter table, with the label already resolved. */
const statuses = computed(() =>
  capabilities.value.map((key) => ({
    key,
    name: capabilityName(key),
    status: single.value ? statusOf(single.value, key) : "",
    note: noteFor(key),
  })),
);
</script>

<template>
  <div class="adapter-capabilities" :class="{ 'adapter-capabilities--single': Boolean(single) }">
    <p v-if="!rows.length" class="adapter-capabilities__empty">
      {{ label("gen_missing_features") }}
    </p>
    <table v-else-if="single">
      <thead>
        <tr>
          <th scope="col">{{ label("gen_capability") }}</th>
          <th scope="col">
            <span class="adapter-capabilities__cell">
              <span>{{ label("gen_status") }}</span>
              <DocHint
                v-for="(hint, idx) in tableHints"
                :key="idx"
                :kind="hint.kind"
                :label="hint.label"
                :text="hint.text"
              />
            </span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="status in statuses" :key="status.key">
          <td>{{ status.name }}</td>
          <td>
            <span class="adapter-capabilities__cell">
              <span>{{ status.status }}</span>
              <DocHint
                v-if="status.note"
                :kind="status.note.kind"
                :label="status.note.label"
                :text="status.note.text"
              />
            </span>
          </td>
        </tr>
      </tbody>
    </table>
    <table v-else>
      <thead>
        <tr>
          <th scope="col">{{ label("gen_package") }}</th>
          <th v-for="key in capabilities" :key="key" scope="col">
            {{ capabilityName(key) }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.key">
          <td>
            <code>{{ row.key }}</code>
          </td>
          <td v-for="key in capabilities" :key="key">
            {{ statusOf(row, key) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.adapter-capabilities__empty {
  color: var(--md-sys-color-on-surface-variant);
}

.adapter-capabilities__cell {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}

.adapter-capabilities--single th:last-child,
.adapter-capabilities--single td:last-child {
  min-width: 11rem;
}
</style>
