<script setup lang="ts">
import { computed, useSlots } from "vue";
import {
  CommandSpec,
  type CommandSpecOption,
  type CommandSpecSyntax,
  type EntityBadge,
  type EntityBadgeTone,
  type ParamSpec,
} from "akari-ui-components/reference";

import { useOptionalAkariConfig } from "../../composables/useAkariConfig";

interface CommandOption {
  flag: string;
  desc: string;
}

const props = withDefaults(
  defineProps<{
    usage: string | string[];
    permission?: string;
    type?: string;
    aliases?: string[];
    options?: CommandOption[];
    params?: ParamSpec;
    prefix?: string;
    platforms?: string | string[];
    excluded?: string | string[];
  }>(),
  {
    permission: "",
    type: "",
    aliases: () => [],
    options: () => [],
    params: () => [],
    prefix: "",
    platforms: "",
    excluded: "",
  },
);

const slots = useSlots();
const hasSlot = computed(() => Boolean(slots.default));
const akari = useOptionalAkariConfig();

// 前缀取自站点配置，站点未配置时按空串处理；正则与事件由消息内容触发，不带前缀。
const resolvedPrefix = computed(() => {
  if (props.type === "regex" || props.type === "event") return "";
  return props.prefix || akari?.value.commandPrefix || "";
});

const syntax = computed<CommandSpecSyntax>(() => {
  if (props.type === "regex" || props.type === "event") return "pattern";
  return resolvedPrefix.value ? "prefix" : "cli";
});

const permissionLabels: Record<string, string> = {
  public: "公开",
  admin: "仅管理员",
  superuser: "仅超级用户授权使用",
  base_superuser: "仅基础超级用户",
};

const typeLabels: Record<string, string> = {
  command: "命令",
  rss: "订阅",
  regex: "正则",
  event: "事件",
  option: "设置",
};

const permissionIcons: Record<string, string> = {
  public: "public",
  admin: "shield",
  superuser: "key",
  base_superuser: "crown",
};

const typeIcons: Record<string, string> = {
  command: "terminal",
  option: "tune",
  rss: "rss_feed",
  regex: "asterisk",
  event: "bolt",
};

const typeTones: Record<string, EntityBadgeTone> = {
  command: "primary",
  option: "neutral",
  rss: "secondary",
  regex: "tertiary",
  event: "secondary",
};

const permissionTones: Record<string, EntityBadgeTone> = {
  public: "neutral",
  admin: "secondary",
  superuser: "primary",
  base_superuser: "error",
};

const platformLabels: Record<string, string> = {
  QQ: "QQ",
  QQBot: "QQBot",
  "QQ|Group": "QQ 群聊",
  "QQ|Private": "QQ 私聊",
  "QQBot|Group": "QQBot 群",
  "QQBot|Guild": "QQBot 频道",
  "Discord|Channel": "Discord 频道",
  Discord: "Discord",
  Telegram: "Telegram",
  KOOK: "KOOK",
  Matrix: "Matrix",
  Web: "Web",
  Console: "控制台",
};

function toList(value?: string | string[]): string[] {
  if (!value) return [];
  return (Array.isArray(value) ? value : [value])
    .map((item) => item.trim())
    .filter(Boolean);
}

function platformText(values: string[]): string {
  return values.map((value) => platformLabels[value] ?? value).join(" / ");
}

const badges = computed<EntityBadge[]>(() => {
  const result: EntityBadge[] = [];

  if (props.type) {
    result.push({
      label: typeLabels[props.type] ?? props.type,
      icon: typeIcons[props.type] ?? "terminal",
      tone: typeTones[props.type] ?? "neutral",
      key: props.type,
    });
  }

  if (props.permission) {
    result.push({
      label: permissionLabels[props.permission] ?? props.permission,
      icon: permissionIcons[props.permission] ?? "shield",
      tone: permissionTones[props.permission] ?? "neutral",
      key: `permission-${props.permission}`,
    });
  }

  const platforms = toList(props.platforms);
  if (platforms.length) {
    result.push({
      label: `仅 ${platformText(platforms)}`,
      icon: "devices",
      tone: "neutral",
      key: "platform",
    });
  }

  const excluded = toList(props.excluded);
  if (excluded.length) {
    result.push({
      label: `${platformText(excluded)} 不可用`,
      icon: "block",
      tone: "error",
      key: "platform-excluded",
    });
  }

  return result;
});

const mappedOptions = computed<CommandSpecOption[]>(() =>
  props.options.map((option) => ({
    flag: option.flag,
    description: option.desc,
  })),
);
</script>

<template>
  <CommandSpec
    :usage="props.usage"
    :prefix="resolvedPrefix"
    :syntax="syntax"
    :badges="badges"
    :aliases="props.aliases"
    :params="props.params"
    :options="mappedOptions"
  >
    <template v-if="hasSlot" #default><slot /></template>
  </CommandSpec>
</template>
