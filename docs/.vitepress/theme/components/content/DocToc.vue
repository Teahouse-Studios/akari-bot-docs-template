<script setup lang="ts">
import { ref } from "vue";
import { onContentUpdated } from "vitepress";
import { TocRail } from "akari-ui-components/reading";

import { useAkariConfig } from "../../composables/useAkariConfig";

const config = useAkariConfig();
const tocRef = ref<{ refresh: () => Promise<void> } | null>(null);

onContentUpdated(() => {
  void tocRef.value?.refresh();
});
</script>

<template>
  <TocRail
    ref="tocRef"
    :enabled="config.toc.enabled"
    :max-depth="config.toc.maxDepth"
    :overline="config.toc.overline"
  />
</template>
