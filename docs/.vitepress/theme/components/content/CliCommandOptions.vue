<script setup lang="ts">
import { computed } from "vue";
import {
  CliOptionsTable,
  type ReferenceCliCommand,
} from "akari-ui-components/reference";

import { useAkariConfig } from "../../composables/useAkariConfig";
import type { CliCommand } from "../../types";
import {
  provideGeneratedReferenceMessages,
  useGeneratedLabels,
} from "./generated";

const props = defineProps<{ command: string }>();

const config = useAkariConfig();
const { label } = useGeneratedLabels();

provideGeneratedReferenceMessages(label, () => ({
  cliOptionColumn: label("gen_option"),
  cliValueColumn: label("gen_value"),
  cliDescriptionColumn: label("gen_comment"),
  cliFlagLabel: label("gen_flag"),
  cliArgumentsLabel: label("gen_arguments"),
  cliMissingCommand: label("gen_missing_command"),
}));

const found = computed<CliCommand | undefined>(() => {
  const commands = config.value.generated.cli ?? {};
  return Object.hasOwn(commands, props.command)
    ? commands[props.command]
    : undefined;
});

const mappedCommand = computed<ReferenceCliCommand | undefined>(() => {
  const entry = found.value;
  if (!entry) return undefined;
  return {
    usage: entry.usage,
    summary: entry.summary,
    arguments: Array.isArray(entry.arguments) ? entry.arguments : [],
    options: Array.isArray(entry.options)
      ? entry.options.map((option) => ({
          names: Array.isArray(option.names) ? option.names : [],
          metavar: option.metavar,
          description: option.help,
          isFlag: option.isFlag,
          required: option.required,
          default: option.default,
        }))
      : [],
  };
});
</script>

<template>
  <CliOptionsTable :command="props.command" :data="mappedCommand" />
</template>
