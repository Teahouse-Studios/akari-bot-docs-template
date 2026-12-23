<script setup lang="ts">
import { computed, ref } from "vue";
import { LoadingBar as UiLoadingBar } from "akari-ui-components/primitives";

import { useLoadingBar } from "../../composables/useLoadingBar";

const barComp = ref<{ element: HTMLElement | null } | null>(null);
const barEl = computed(() => barComp.value?.element ?? null);
const { progress, visible, booting } = useLoadingBar(barEl);
</script>

<template>
  <UiLoadingBar
    ref="barComp"
    :progress="progress"
    :visible="visible"
    :booting="booting"
  />
</template>
