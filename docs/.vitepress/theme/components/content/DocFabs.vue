<script setup lang="ts">
import { ref } from "vue";
import { onContentUpdated } from "vitepress";
import { ReadingFabs } from "akari-ui-components/reading";

import { useAkariConfig } from "../../composables/useAkariConfig";
import { useAkariSettings } from "../../composables/useSettings";

const config = useAkariConfig();
const { settings } = useAkariSettings();
const fabsRef = ref<{ refresh: () => void } | null>(null);

onContentUpdated(() => {
  fabsRef.value?.refresh();
});
</script>

<template>
  <ReadingFabs
    ref="fabsRef"
    :show-toc="config.toc.enabled"
    :max-depth="config.toc.maxDepth"
    :overline="config.toc.overline"
    :motion="settings.motion"
  />
</template>
