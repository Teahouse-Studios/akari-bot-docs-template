<script setup lang="ts">
import { computed } from "vue";
import {
  CalloutBox,
  type CalloutKind,
  type CalloutType,
} from "akari-ui-components/prose";

const CALLOUT_KINDS: ReadonlySet<CalloutKind> = new Set<CalloutKind>([
  "info",
  "tip",
  "warning",
  "danger",
  "example",
  "help",
  "deprecated",
]);

const props = withDefaults(
  defineProps<{
    type?: string;
    title?: string;
    collapsible?: boolean;
    defaultOpen?: boolean;
    variant?: CalloutType;
  }>(),
  {
    type: "info",
    title: "",
    collapsible: false,
    defaultOpen: true,
  },
);

const kind = computed<CalloutKind>(() =>
  CALLOUT_KINDS.has(props.type as CalloutKind)
    ? (props.type as CalloutKind)
    : "info",
);
</script>

<template>
  <CalloutBox
    :kind="kind"
    :title="props.title"
    :collapsible="props.collapsible"
    :default-open="props.defaultOpen"
    :type="props.variant"
  >
    <slot />
  </CalloutBox>
</template>
