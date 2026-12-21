<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useSlots } from "vue"

import { useOptionalAkariConfig } from "../../composables/useAkariConfig"
import ModuleAlias from "./ModuleAlias.vue"
import {
  optionFlagTokens,
  paramDocs,
  usageSegments,
  type ParamSpec,
  type UsageSegment,
} from "./facts"

interface CommandOption {
  flag: string
  desc: string
}

const props = withDefaults(
  defineProps<{
    usage: string | string[]
    permission?: string
    type?: string
    aliases?: string[]
    options?: CommandOption[]
    params?: ParamSpec
    prefix?: string
    platforms?: string | string[]
    excluded?: string | string[]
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
)

const akari = useOptionalAkariConfig()

const usages = computed(() => (Array.isArray(props.usage) ? props.usage : [props.usage]))

// 前缀取自站点配置，站点未配置时按空串处理；正则与事件由消息内容触发，不带前缀。
const commandPrefix = computed(() => {
  if (props.type === "regex" || props.type === "event") return ""
  return props.prefix || akari?.value.commandPrefix || ""
})

const prefixedUsages = computed(() =>
  usages.value.map((line) => `${commandPrefix.value}${line}`),
)

const parsedUsages = computed(() => prefixedUsages.value.map((line) => usageSegments(line)))

const params = computed(() => paramDocs(usages.value, props.params))

const documentedParams = computed(() => params.value.filter((param) => param.description))

const paramByName = computed(() => new Map(params.value.map((param) => [param.name, param])))

const optionByFlag = computed(() => {
  const map = new Map<string, CommandOption>()
  for (const option of props.options) {
    for (const token of optionFlagTokens(option.flag)) {
      if (!map.has(token)) {
        map.set(token, option)
      }
    }
  }
  return map
})

const hasParams = computed(() =>
  parsedUsages.value.some((line) => line.some((segment) => segment.kind === "param")),
)

// 无参数用法是完整命令的简写，与带参数的写法并排会读成前缀关系，改为逐行排列。
const stackUsages = computed(
  () =>
    parsedUsages.value.length > 1 &&
    parsedUsages.value.some((line) => !line.some((segment) => segment.kind === "param")),
)

const hasOptional = computed(() =>
  parsedUsages.value.some((line) =>
    line.some((segment) => segment.kind === "param" && !segment.required),
  ),
)

const active = ref("")

function isInteractive(
  segment: UsageSegment,
): segment is Exclude<UsageSegment, { kind: "text" }> {
  return segment.kind === "param" || segment.kind === "option"
}

function segmentKey(segment: Exclude<UsageSegment, { kind: "text" }>): string {
  return `${segment.kind}:${segment.name}`
}

function segmentDescription(segment: Exclude<UsageSegment, { kind: "text" }>): string {
  if (segment.kind === "param") {
    return paramByName.value.get(segment.name)?.description ?? ""
  }
  return optionByFlag.value.get(segment.name)?.desc ?? ""
}

function segmentMeta(segment: Exclude<UsageSegment, { kind: "text" }>): string {
  if (segment.kind === "param") {
    return segment.required ? "必填" : "可选"
  }
  return segment.required ? "必填选项" : "可选选项"
}

function ariaLabel(segment: UsageSegment): string {
  if (!isInteractive(segment)) return ""
  const detail = segmentDescription(segment)
  const meta = segmentMeta(segment)
  return detail ? `${segment.name}：${detail}，${meta}` : `${segment.name}：${meta}`
}

function segmentClass(segment: UsageSegment): Record<string, boolean> {
  const interactive = isInteractive(segment)
  return {
    "command-usage__param": interactive,
    "command-usage__option": segment.kind === "option",
    "is-active": interactive && active.value === segmentKey(segment),
  }
}

const permissionLabels: Record<string, string> = {
  public: "公开",
  admin: "仅管理员",
  superuser: "仅超级用户授权使用",
  base_superuser: "仅基础超级用户",
}

const typeLabels: Record<string, string> = {
  command: "命令",
  rss: "订阅",
  regex: "正则",
  event: "事件",
  option: "设置",
}

const permissionIcons: Record<string, string> = {
  public: "public",
  admin: "shield",
  superuser: "key",
  base_superuser: "crown",
}

const typeIcons: Record<string, string> = {
  command: "terminal",
  option: "tune",
  rss: "rss_feed",
  regex: "asterisk",
  event: "bolt",
}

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
}

function toList(value?: string | string[]): string[] {
  if (!value) return []
  return (Array.isArray(value) ? value : [value]).map((item) => item.trim()).filter(Boolean)
}

function platformText(values: string[]): string {
  return values.map((value) => platformLabels[value] || value).join(" / ")
}

const platformList = computed(() => toList(props.platforms))

const excludedList = computed(() => toList(props.excluded))

const platformTextValue = computed(() => platformText(platformList.value))

const excludedTextValue = computed(() => platformText(excludedList.value))

const hasMeta = computed(
  () =>
    Boolean(props.type || props.permission) ||
    platformList.value.length > 0 ||
    excludedList.value.length > 0,
)

const slots = useSlots()

const hasSlot = computed(() => Boolean(slots.default))

// 插槽里的示例会随交互追加消息，高度用过渡补齐，避免整块瞬间撑开。
const slotInner = ref<HTMLElement | null>(null)

const slotHeight = ref(0)

const slotReady = ref(false)

let slotObserver: ResizeObserver | undefined

function measureSlot() {
  slotHeight.value = slotInner.value?.offsetHeight ?? 0
}

onMounted(() => {
  if (!hasSlot.value) return
  measureSlot()
  requestAnimationFrame(() => {
    slotReady.value = true
  })
  if (!slotInner.value || typeof ResizeObserver === "undefined") return
  slotObserver = new ResizeObserver(measureSlot)
  slotObserver.observe(slotInner.value)
})

onBeforeUnmount(() => slotObserver?.disconnect())
</script>

<template>
  <section class="command-usage">
    <p v-if="hasMeta" class="command-usage__meta">
      <span v-if="props.type" class="meta-badge" :class="`meta-badge--${props.type}`">
        <m3e-icon class="meta-badge__icon" :name.attr="typeIcons[props.type] || 'terminal'"></m3e-icon>
        {{ typeLabels[props.type] || props.type }}
      </span>
      <span
        v-if="props.permission"
        class="meta-badge"
        :class="`meta-badge--permission-${props.permission}`"
      >
        <m3e-icon
          class="meta-badge__icon"
          :name="permissionIcons[props.permission] || 'shield'"
        ></m3e-icon>
        {{ permissionLabels[props.permission] || props.permission }}
      </span>
      <span v-if="platformList.length" class="meta-badge meta-badge--platform">
        <m3e-icon class="meta-badge__icon" name="devices"></m3e-icon>
        仅 {{ platformTextValue }}
      </span>
      <span
        v-if="excludedList.length"
        class="meta-badge meta-badge--platform meta-badge--platform-excluded"
      >
        <m3e-icon class="meta-badge__icon" name="block"></m3e-icon>
        {{ excludedTextValue }} 不可用
      </span>
    </p>
    <!-- 别名单独成行，与模块说明里的写法一致：名字可能很长，塞进胶囊会把它顶出正文列 -->
    <ModuleAlias v-if="props.aliases.length" :names="props.aliases" class="command-usage__aliases" />
    <p class="command-usage__usage" :class="{ 'command-usage__usage--stacked': stackUsages }">
      <span class="command-usage__label">
        <m3e-icon class="command-usage__icon" name="terminal"></m3e-icon>用法：
      </span>
      <span class="command-usage__lines">
        <code v-for="(line, lineIndex) in parsedUsages" :key="lineIndex" class="command-usage__line"><span v-for="(segment, segmentIndex) in line" :key="segmentIndex" :class="segmentClass(segment)" :tabindex="isInteractive(segment) ? 0 : undefined" :aria-label="isInteractive(segment) ? ariaLabel(segment) : undefined" @mouseenter="isInteractive(segment) && (active = segmentKey(segment))" @mouseleave="isInteractive(segment) && (active = '')" @focus="isInteractive(segment) && (active = segmentKey(segment))" @blur="isInteractive(segment) && (active = '')">{{ segment.text }}<span v-if="isInteractive(segment)" class="command-usage__tip" role="tooltip" aria-hidden="true"><span v-if="segmentDescription(segment)" class="command-usage__tip-desc">{{ segmentDescription(segment) }}</span><span class="command-usage__tip-meta">{{ segmentMeta(segment) }}</span></span></span></code>
      </span>
    </p>
    <ul v-if="documentedParams.length" class="command-usage__params">
      <li v-for="param in documentedParams" :key="param.name">
        <code>{{ param.symbol }}</code>
        <span class="command-usage__param-desc">{{ param.description }}</span>
        <span class="command-usage__param-flag">{{ param.required ? "必填" : "可选" }}</span>
      </li>
    </ul>
    <p v-if="hasParams" class="command-usage__syntax">{{ hasOptional ? "尖括号表示必填参数，方括号表示可选参数。" : "尖括号表示必填参数。" }}</p>
    <ul v-if="props.options.length" class="command-usage__options">
      <li v-for="option in props.options" :key="option.flag">
        <code>{{ option.flag }}</code>
        {{ option.desc }}
      </li>
    </ul>
    <div
      v-if="hasSlot"
      class="command-usage__slot"
      :class="{ 'command-usage__slot--ready': slotReady }"
      :style="slotReady ? { height: `${slotHeight}px` } : undefined"
    >
      <div ref="slotInner" class="command-usage__slot-inner">
        <slot />
      </div>
    </div>
  </section>
</template>

