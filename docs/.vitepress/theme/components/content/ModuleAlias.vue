<script setup lang="ts">
import { computed } from "vue";

import { DEFAULT_FACT_LABELS, aliasNames } from "./facts";
import { useOptionalGeneratedLabels } from "./generated";

const props = defineProps<{ names?: string | string[] }>();
const { label } = useOptionalGeneratedLabels(DEFAULT_FACT_LABELS);

const items = computed(() => aliasNames(props.names));
</script>

<template>
  <p v-if="items.length" class="module-alias">
    <span class="module-alias__label">
      <m3e-icon class="module-alias__icon" name="sell"></m3e-icon
      >{{ label("gen_alias_label") }}
    </span>
    <code v-for="name in items" :key="name">{{ name }}</code>
  </p>
</template>
