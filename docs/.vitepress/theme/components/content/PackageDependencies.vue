<script setup lang="ts">
import { computed } from "vue";
import { DependencyList } from "akari-ui-components/reference";

import { useAkariConfig } from "../../composables/useAkariConfig";

const props = defineProps<{ package: string }>();
const config = useAkariConfig();

const items = computed(() => config.value.dependencies[props.package] ?? []);
</script>

<template>
  <DependencyList :items="items" />
</template>
