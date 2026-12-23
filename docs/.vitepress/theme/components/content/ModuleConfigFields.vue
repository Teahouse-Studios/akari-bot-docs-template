<script setup lang="ts">
import { computed } from "vue";
import {
  ConfigSchemaTable,
  type FieldHintInput,
  type ReferenceConfigField,
} from "akari-ui-components/reference";

import { useAkariConfig } from "../../composables/useAkariConfig";
import type { GeneratedConfigTable } from "../../types";
import {
  configInstanceText,
  configLocationText,
  isSecretTableName,
} from "./facts";
import {
  provideGeneratedReferenceMessages,
  useGeneratedLabels,
} from "./generated";

const props = withDefaults(
  defineProps<{
    table: string;
    file?: string;
    globalFile?: string | false;
    instance?: string;
    notes?: Record<string, FieldHintInput>;
    hints?: FieldHintInput[];
  }>(),
  {
    globalFile: undefined,
  },
);

const config = useAkariConfig();
const { label } = useGeneratedLabels();

provideGeneratedReferenceMessages(label, () => {
  const secret = label("gen_secret");
  return {
    schemaLocationLabel: label("gen_config_location"),
    schemaSecretTag: secret,
    schemaSecretBadge: secret.replace(/^[（(]|[)）]$/g, ""),
  };
});

const isSecretTable = computed(() => isSecretTableName(props.table.trim()));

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

const mappedFields = computed<ReferenceConfigField[] | undefined>(() => {
  if (!found.value) return undefined;
  const list = Array.isArray(found.value.fields) ? found.value.fields : [];
  return list.map((field) => ({
    name: field.name,
    type: field.type,
    default: field.default,
    secret: field.secret,
    description: field.comment,
    required: field.required,
  }));
});
</script>

<template>
  <ConfigSchemaTable
    :schema="props.table"
    :fields="mappedFields"
    :file="props.file"
    :location-hint="locationHint"
    :secret="isSecretTable"
    :notes="props.notes"
    :hints="props.hints"
  />
</template>
