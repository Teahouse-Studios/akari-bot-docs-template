<script setup lang="ts">
import {
  ThemeSettingsPanel,
  type AkariThemeSettings,
} from "akari-ui-components/settings";

import { useAkariConfig } from "../../composables/useAkariConfig";
import { useAkariSettings } from "../../composables/useSettings";

defineOptions({ inheritAttrs: false });

const config = useAkariConfig();
const api = useAkariSettings();

function onSettingChange(
  key: keyof AkariThemeSettings,
  value: AkariThemeSettings[keyof AkariThemeSettings],
): void {
  switch (key) {
    case "color":
      api.setSetting("color", value as AkariThemeSettings["color"]);
      break;
    case "scheme":
      api.setSetting("scheme", value as AkariThemeSettings["scheme"]);
      break;
    case "variant":
      api.setSetting("variant", value as AkariThemeSettings["variant"]);
      break;
    case "contrast":
      api.setSetting("contrast", value as AkariThemeSettings["contrast"]);
      break;
    case "motion":
      api.setSetting("motion", value as AkariThemeSettings["motion"]);
      break;
    case "direction":
      api.setSetting("direction", value as AkariThemeSettings["direction"]);
      break;
    case "textSize":
      api.setSetting("textSize", value as AkariThemeSettings["textSize"]);
      break;
  }
}
</script>

<template>
  <ThemeSettingsPanel
    v-bind="$attrs"
    :model-value="api.settings"
    :sections="config.settings.sections"
    :labels="config.settings.labels"
    @change="onSettingChange"
  />
</template>
