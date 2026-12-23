<script setup lang="ts">
import { computed, ref } from "vue";
import { onContentUpdated, useData } from "vitepress";
import { ReadingFabs, resolveTocDepth } from "akari-ui-components/reading";

import { useAkariConfig } from "../../composables/useAkariConfig";
import { useAkariSettings } from "../../composables/useSettings";

const config = useAkariConfig();
const { frontmatter } = useData();
const { settings } = useAkariSettings();
const fabsRef = ref<{ refresh: () => void } | null>(null);

const showToc = computed(
  () =>
    config.value.toc.enabled &&
    frontmatter.value.toc !== false &&
    frontmatter.value.outline !== false,
);
const maxDepth = computed(() =>
  resolveTocDepth(frontmatter.value, config.value.toc.maxDepth),
);

onContentUpdated(() => {
  if (showToc.value) fabsRef.value?.refresh();
});
</script>

<template>
  <ReadingFabs
    ref="fabsRef"
    :show-toc="showToc"
    :max-depth="maxDepth"
    :overline="config.toc.overline"
    :motion="settings.motion"
  />
</template>
