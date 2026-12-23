<script setup lang="ts">
import { FactLine } from "akari-ui-components/reference";

import type { FactSegment } from "./facts";

const props = defineProps<{
  segments?: FactSegment[];
  paragraphs?: FactSegment[][];
  kind: string;
}>();
</script>

<template>
  <FactLine
    :segments="props.segments"
    :paragraphs="props.paragraphs"
    :class="props.kind ? `module-fact--${props.kind}` : undefined"
  />
</template>
