<script setup lang="ts">
import { useData } from "vitepress";
import { PageHero } from "akari-ui-components/reading";

import { useAkariColorScheme } from "../../composables/useColorScheme";
import { useHero } from "../../composables/useHero";
import { usePagePattern } from "../../composables/usePattern";

const { page } = useData();
const hero = useHero();
const { resolved: scheme } = useAkariColorScheme();
const pattern = usePagePattern();
</script>

<template>
  <PageHero
    v-if="hero"
    :hero="hero"
    :title="page.title"
    :scheme="scheme ?? undefined"
    :pattern="pattern"
  />
</template>
