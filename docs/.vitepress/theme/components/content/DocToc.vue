<script setup lang="ts">
import { computed, ref } from "vue";
import { onContentUpdated, useData } from "vitepress";
import { TocRail, resolveTocDepth } from "akari-ui-components/reading";

import { useAkariConfig } from "../../composables/useAkariConfig";

const config = useAkariConfig();
const { frontmatter } = useData();
const tocRef = ref<{ refresh: () => Promise<void> } | null>(null);

const enabled = computed(
  () =>
    config.value.toc.enabled &&
    frontmatter.value.toc !== false &&
    frontmatter.value.outline !== false,
);
const maxDepth = computed(() =>
  resolveTocDepth(frontmatter.value, config.value.toc.maxDepth),
);

onContentUpdated(() => {
  if (enabled.value) void tocRef.value?.refresh();
});
</script>

<template>
  <TocRail
    ref="tocRef"
    :enabled="enabled"
    :max-depth="maxDepth"
    :overline="config.toc.overline"
  />
</template>
