<script setup lang="ts">
import {
  LinkCard,
  type LinkCardImageFit,
  type LinkCardType,
} from "akari-ui-components/prose";

const props = defineProps<{
  title: string;
  description?: string;
  url?: string;
  image?: string;
  domain?: string;
  imageFit?: LinkCardImageFit;
  type?: LinkCardType;
}>();
</script>

<template>
  <LinkCard v-bind="props" />
</template>
