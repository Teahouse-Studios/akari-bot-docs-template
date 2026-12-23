<script setup lang="ts">
import { computed } from "vue";
import { InlineTagList } from "akari-ui-components/reference";

import { useAkariConfig } from "../../composables/useAkariConfig";

const config = useAkariConfig();
const languages = computed(() => Object.values(config.value.supportedLanguages));
const emptyText = computed(() =>
  /^zh\b/i.test(config.value.lang) ? "以已安装包为准" : undefined,
);
</script>

<template>
  <InlineTagList :items="languages" :empty-text="emptyText" />
</template>
