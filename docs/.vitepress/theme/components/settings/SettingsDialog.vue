<script setup lang="ts">
import { computed } from "vue";
import { useHostSettingsPanels } from "akari-ui-components/core";
import { MorphDialog } from "akari-ui-components/motion";

import { useAkariI18n } from "../../composables/useI18n";
import { useAkariConfig } from "../../composables/useAkariConfig";
import { useAkariSettings } from "../../composables/useSettings";
import { useAkariSettingsDialog } from "../../composables/useSettingsDialog";
import { AKARI_SETTINGS_ID } from "../../constants";
import SettingsPanel from "./SettingsPanel.vue";

const config = useAkariConfig();
const { t } = useAkariI18n();
const { settings } = useAkariSettings();
const dialog = useAkariSettingsDialog();
const hostSettingsPanels = useHostSettingsPanels();

// `akari.components.Settings` replaces the panel inside the dialog.
const panel = computed(() => config.value.components.Settings ?? SettingsPanel);
</script>

<template>
  <MorphDialog
    class="akari-settings-dialog"
    :state="dialog"
    title-id="akari-settings-dialog-title"
    :title="config.settings.title"
    icon="settings"
    :close-label="t('settingsClose')"
    width="560px"
    :motion="settings.motion"
  >
    <div
      :id="AKARI_SETTINGS_ID"
      class="akari-settings-dialog__body"
      :class="{
        'akari-settings-dialog__body--with-extras':
          hostSettingsPanels.length > 0,
      }"
    >
      <component :is="panel" />
      <template
        v-for="(ExtraPanel, index) in hostSettingsPanels"
        :key="index"
      >
        <m3e-divider class="akari-settings-dialog__divider" />
        <div class="akari-settings-dialog__extra">
          <component :is="ExtraPanel" />
        </div>
      </template>
    </div>
  </MorphDialog>
</template>

<style scoped>
/*
 * A column, so the panel shrinks to the dialog's height and scrolls itself
 * (in a row its 100% height would not resolve, and it would grow to its
 * content, past the dialog's edge).
 */
.akari-settings-dialog__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}

.akari-settings-dialog__body--with-extras {
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(
      --m3e-scrollbar-thumb-color,
      var(--md-sys-color-outline)
    )
    transparent;
}

.akari-settings-dialog__body--with-extras :deep(.akari-settings) {
  flex: none;
  block-size: auto;
  overflow: visible;
}

.akari-settings-dialog__divider {
  flex: none;
  margin-inline: 16px;
}

.akari-settings-dialog__extra {
  flex: none;
  padding: 16px;
}
</style>
