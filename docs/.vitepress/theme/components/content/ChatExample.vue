<script setup lang="ts">
import { computed } from "vue";
import {
  ChatTranscript,
  type ChatButton,
  type ChatCard,
  type ChatMessage,
  type ChatTranscriptType,
} from "akari-ui-components/prose";

import { useOptionalAkariConfig } from "../../composables/useAkariConfig";

const props = withDefaults(
  defineProps<{
    /** 简写日志：`用户：…` / `机器人：…`，无前缀的行续接上一条。 */
    log?: string[];
    /** 需要显式控制角色时的消息数组，优先于 `log`。 */
    messages?: ChatMessage[];
    /** 气泡上方的说明，留空时不显示。 */
    caption?: string;
    /** 机器人头像，覆盖站点配置。 */
    botAvatar?: string;
    /** 消息下方附带的操作按钮；点击后把回复追加到对话末尾。 */
    buttons?: ChatButton[];
    /** 固定示例内所有图片的宽度（像素），用于同一气泡内多张图需要对齐的场景。 */
    imageWidth?: number;
    /** 机器人回复的卡片消息，渲染在对话末尾。 */
    card?: ChatCard | null;
    /** 点击任一按钮后禁用同组其余按钮，适用于一次性的验证选择。 */
    oneShot?: boolean;
    /** 展示变体（由主题预设或调用方控制）。 */
    type?: ChatTranscriptType;
  }>(),
  {
    log: () => [],
    messages: () => [],
    caption: "",
    botAvatar: "",
    buttons: () => [],
    imageWidth: 0,
    card: null,
    oneShot: false,
  },
);

const config = useOptionalAkariConfig();

const assistantAvatar = computed(
  () =>
    props.botAvatar?.trim() ||
    config?.value.brand?.avatar ||
    config?.value.chatAvatar ||
    "",
);
</script>

<template>
  <ChatTranscript
    :log="props.log"
    :messages="props.messages"
    :caption="props.caption"
    :assistant-avatar="assistantAvatar"
    :buttons="props.buttons"
    :image-width="props.imageWidth"
    :card="props.card"
    :one-shot="props.oneShot"
    :type="props.type"
  />
</template>
