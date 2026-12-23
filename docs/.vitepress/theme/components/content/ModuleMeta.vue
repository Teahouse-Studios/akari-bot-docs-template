<script setup lang="ts">
import { computed } from "vue";
import {
  EntityMeta,
  type EntityBadge,
  type EntityBadgeTone,
  type EntityMetaItem,
} from "akari-ui-components/reference";

interface ModuleMetaEntry {
  name: string;
  aliases?: string[];
  type?: string[];
  permission?: string;
  platforms?: string[];
  excluded?: string[];
  forced?: boolean;
  hidden?: boolean;
  note?: string;
}

const props = defineProps<{ modules: ModuleMetaEntry[] }>();

const typeLabels: Record<string, string> = {
  command: "命令",
  rss: "订阅",
  regex: "正则",
  event: "事件",
  option: "设置",
};

const typeIcons: Record<string, string> = {
  command: "terminal",
  rss: "rss_feed",
  regex: "asterisk",
  event: "bolt",
  option: "tune",
};

const typeTones: Record<string, EntityBadgeTone> = {
  command: "primary",
  rss: "secondary",
  regex: "tertiary",
  event: "secondary",
  option: "neutral",
};

const permissionLabels: Record<string, string> = {
  public: "公开",
  admin: "管理员",
  superuser: "超级用户",
  base_superuser: "基础超级用户",
};

const permissionIcons: Record<string, string> = {
  public: "public",
  admin: "shield",
  superuser: "key",
  base_superuser: "crown",
};

const permissionTones: Record<string, EntityBadgeTone> = {
  public: "neutral",
  admin: "secondary",
  superuser: "primary",
  base_superuser: "error",
};

const platformLabels: Record<string, string> = {
  QQBot: "QQ",
  "QQBot|Group": "QQ 群",
  "QQBot|Guild": "QQ 频道",
  Discord: "Discord",
  Telegram: "Telegram",
  KOOK: "KOOK",
  Matrix: "Matrix",
  Web: "Web",
  Console: "控制台",
};

function labelFor(value: string, labels: Record<string, string>): string {
  return labels[value] ?? value;
}

function buildBadges(entry: ModuleMetaEntry): EntityBadge[] {
  const badges: EntityBadge[] = [];

  for (const kind of entry.type ?? []) {
    badges.push({
      label: labelFor(kind, typeLabels),
      icon: typeIcons[kind],
      tone: typeTones[kind] ?? "neutral",
      key: kind,
    });
  }

  if (entry.permission) {
    badges.push({
      prefix: "模块权限",
      label: labelFor(entry.permission, permissionLabels),
      icon: permissionIcons[entry.permission],
      tone: permissionTones[entry.permission] ?? "neutral",
      key: `permission-${entry.permission}`,
    });
  }

  if (entry.forced) {
    badges.push({
      label: "强制开启",
      icon: "lock",
      tone: "error",
      key: "forced",
    });
  }

  if (entry.hidden) {
    badges.push({
      label: "已隐藏",
      icon: "visibility_off",
      tone: "neutral",
      key: "hidden",
    });
  }

  for (const platform of entry.platforms ?? []) {
    badges.push({
      label: `仅 ${labelFor(platform, platformLabels)}`,
      icon: "devices",
      tone: "neutral",
      key: "platform",
    });
  }

  for (const platform of entry.excluded ?? []) {
    badges.push({
      label: `${labelFor(platform, platformLabels)} 不可用`,
      icon: "block",
      tone: "error",
      key: "platform-excluded",
    });
  }

  return badges;
}

const items = computed<EntityMetaItem[]>(() =>
  props.modules.map((entry) => ({
    name: entry.name,
    aliases: entry.aliases,
    note: entry.note,
    badges: buildBadges(entry),
  })),
);
</script>

<template>
  <EntityMeta :items="items" />
</template>
