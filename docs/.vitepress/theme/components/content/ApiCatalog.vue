<script setup lang="ts">
import { computed } from "vue";
import { ApiCatalog as AkariApiCatalog } from "akari-ui-components/reference";

import { useAkariConfig } from "../../composables/useAkariConfig";

const config = useAkariConfig();
const groups = computed(() => config.value.apiCatalog?.groups ?? []);
</script>

<template>
  <AkariApiCatalog :groups="groups" />
</template>
