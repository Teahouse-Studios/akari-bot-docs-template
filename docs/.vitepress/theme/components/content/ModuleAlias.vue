<script setup lang="ts">
import { computed } from "vue";
import { AliasBar } from "akari-ui-components/reference";

import { DEFAULT_FACT_LABELS } from "./facts";
import { useOptionalGeneratedLabels } from "./generated";

const props = defineProps<{ names?: string | string[] }>();
const { label } = useOptionalGeneratedLabels(DEFAULT_FACT_LABELS);

const aliasLabel = computed(() => label("gen_alias_label"));
</script>

<template>
  <AliasBar :names="props.names" :label="aliasLabel" />
</template>
