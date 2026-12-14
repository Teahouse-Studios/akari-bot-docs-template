<script setup lang="ts">
import { computed } from "vue";

import { DEFAULT_FACT_LABELS, dataSegments } from "./facts";
import { useOptionalGeneratedLabels } from "./generated";
import ModuleFactLine from "./ModuleFactLine.vue";

// 布尔属性未传入时会按 false 处理，此处明确设为 true 以默认列出表名。
const props = withDefaults(
  defineProps<{
    tables?: string | string[];
    model?: string;
    list?: boolean;
  }>(),
  { list: true },
);

const { label } = useOptionalGeneratedLabels(DEFAULT_FACT_LABELS);

function resolveDataLabel(
  key: string,
  params?: Readonly<Record<string, string | number>>,
): string {
  switch (key) {
    case "gen_data_none":
      return label("gen_data_none", params);
    case "gen_data_count":
      return label("gen_data_count", params);
    case "gen_data_list":
      return label("gen_data_list", params);
    default:
      return "";
  }
}

const segments = computed(() => dataSegments(props, resolveDataLabel));
</script>

<template>
  <ModuleFactLine kind="data" :segments="segments" />
</template>
