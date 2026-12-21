<script setup lang="ts">
import { computed } from "vue";

import { useAkariConfig } from "../../composables/useAkariConfig";
import type { GeneratedConfigField, GeneratedConfigTable } from "../../types";
import DocHint from "./DocHint.vue";
import { configInstanceText, configLocationText, isSecretTableName } from "./facts";
import { useGeneratedLabels } from "./generated";

type HintKind = "detail" | "tip" | "rule" | "limit";
interface FieldHint {
  label?: string;
  kind?: HintKind;
  text: string;
}
type FieldNoteInput = string | FieldHint;

const props = withDefaults(
  defineProps<{
    table: string;
    file?: string;
    globalFile?: string | false;
    instance?: string;
    notes?: Record<string, FieldNoteInput>;
    hints?: FieldNoteInput[];
  }>(),
  {
    globalFile: undefined,
  },
);

function normalizeHint(input?: FieldNoteInput): FieldHint | undefined {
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

function noteFor(fieldName: string): FieldHint | undefined {
  const notes = props.notes;
  if (!notes) return undefined;
  return normalizeHint(notes[fieldName]);
}

const tableHints = computed<FieldHint[]>(() =>
  (props.hints ?? [])
    .map(normalizeHint)
    .filter((item): item is FieldHint => Boolean(item)),
);

const config = useAkariConfig();
const { label } = useGeneratedLabels();

const isSecretTable = computed(() => isSecretTableName(props.table.trim()));
const secretBadge = computed(() =>
  label("gen_secret").replace(/^[（(]|[)）]$/g, ""),
);
const locationHint = computed(() =>
  [
    configLocationText(
      { table: props.table, file: props.file, globalFile: props.globalFile },
      label,
    ),
    configInstanceText({ table: props.table, instance: props.instance }, label),
  ]
    .filter(Boolean)
    .join("\n"),
);

/**
 * The engine writes one entry per table under each package, so the first
 * table whose name matches is the one the page asks for.
 */
const found = computed<GeneratedConfigTable | undefined>(() => {
  const packages = config.value.generated.packages ?? {};
  for (const entry of Object.values(packages)) {
    const tables = entry?.facts?.config;
    if (!Array.isArray(tables)) continue;
    for (const table of tables) {
      if (table?.table === props.table) return table;
    }
  }
  return undefined;
});

const fields = computed<GeneratedConfigField[]>(() => {
  const list = found.value?.fields;
  return Array.isArray(list) ? list : [];
});

/** Defaults arrive as Python literals already serialized to JSON values. */
function defaultValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") {
    return label(value ? "gen_true" : "gen_false");
  }
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  const text = JSON.stringify(value);
  return text === undefined ? String(value) : text;
}

const rows = computed(() =>
  fields.value.map((field) => ({
    name: field.name,
    type: field.type,
    comment: field.comment,
    required: field.required === true,
    secret: field.secret === true,
    defaultText: defaultValue(field.default),
    note: noteFor(field.name),
  })),
);
</script>

<template>
  <div class="module-config-fields">
    <p v-if="!found" class="module-config-fields__empty">
      {{ label("gen_missing_config", { table: props.table }) }}
    </p>
    <p v-else-if="!rows.length" class="module-config-fields__empty">
      {{ label("gen_empty_config") }}
    </p>
    <template v-else>
      <div class="module-config-fields__header">
        <code class="module-config-fields__table">{{ props.table }}</code>
        <span v-if="isSecretTable" class="module-config-fields__secret-badge">{{
          secretBadge
        }}</span>
        <DocHint
          v-if="locationHint"
          kind="detail"
          :label="label('gen_config_location')"
          :text="locationHint"
        />
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">{{ label("gen_field") }}</th>
            <th scope="col">{{ label("gen_type") }}</th>
            <th scope="col">{{ label("gen_default") }}</th>
            <th scope="col">
              <span class="module-config-fields__comment-header">
                <span>{{ label("gen_comment") }}</span>
                <DocHint
                  v-for="(hint, idx) in tableHints"
                  :key="idx"
                  :label="hint.label"
                  :kind="hint.kind"
                  :text="hint.text"
                />
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.name">
            <td>
              <span class="module-config-fields__name">
                <code>{{ row.name }}</code>
                <span v-if="row.required" class="module-config-fields__tag">{{
                  label("gen_required")
                }}</span>
                <span v-if="row.secret" class="module-config-fields__tag">{{
                  label("gen_secret")
                }}</span>
              </span>
            </td>
            <td>{{ row.type || label("gen_placeholder") }}</td>
            <td>
              <code v-if="row.defaultText">{{ row.defaultText }}</code>
              <span v-else>{{ label("gen_placeholder") }}</span>
            </td>
            <td>
              {{ row.comment }}
              <DocHint
                v-if="row.note"
                :label="row.note.label"
                :kind="row.note.kind"
                :text="row.note.text"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </template>
  </div>
</template>

<style scoped>
.module-config-fields__header {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin: 1.25rem 0 0.5rem;
}

.module-config-fields__table {
  padding: 2px 10px;
  border: none;
  border-radius: var(--md-sys-shape-corner-small, 8px);
  background: var(--md-sys-color-surface-container-high);
  color: var(--md-sys-color-on-surface);
  font-size: 0.92rem;
  font-weight: 600;
  line-height: 1.5;
}

.module-config-fields__secret-badge {
  padding: 1px 8px;
  border-radius: var(--md-sys-shape-corner-full, 9999px);
  background: var(--md-sys-color-tertiary-container);
  color: var(--md-sys-color-on-tertiary-container);
  font-size: var(--md-sys-typescale-body-small-font-size, 0.75rem);
  font-weight: 500;
  line-height: 1.5;
}

.module-config-fields > table {
  margin-top: 0;
}

.module-config-fields__empty {
  color: var(--md-sys-color-on-surface-variant);
}

.module-config-fields__name {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: baseline;
}

.module-config-fields__comment-header {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.module-config-fields__tag {
  color: var(--md-sys-color-on-surface-variant);
  font-size: var(--md-sys-typescale-body-small-font-size, 0.75rem);
}
</style>
