export {
  CONTRAST_OPTIONS,
  CONTRAST_VALUES,
  DEFAULT_SETTINGS,
  DIRECTION_OPTIONS,
  DIRECTION_VALUES,
  MOTION_OPTIONS,
  MOTION_VALUES,
  SCHEME_VALUES,
  SETTINGS_SECTION_KEYS,
  TEXT_SIZE_OPTIONS,
  TEXT_SIZE_VALUES,
  VARIANT_OPTIONS,
  VARIANT_VALUES,
} from "akari-ui-components/settings";
import type {
  AkariColorScheme,
  AkariMessages,
  SettingsSectionKey,
} from "./types";

export const AKARI_CONTENT_ID = "akari-doc-content";
export const AKARI_SIDEBAR_ID = "akari-sidebar";
export const AKARI_SETTINGS_ID = "akari-settings";
export const SETTINGS_STORAGE_KEY = "akari-docs-settings";

// Navigation layout breakpoints, aligned with the M3 window size classes
// used by m3.material.io. Keep in sync with the media queries in base.css.
export const AKARI_NAV_RAIL_QUERY = "(min-width: 960px)";
export const AKARI_NAV_DRAWER_PINNED_QUERY = "(min-width: 1600px)";

export const DEFAULT_SEARCH_SHORTCUT = "k";
export const DEFAULT_SEARCH_MAX_RESULTS = 8;
export const DEFAULT_SEARCH_DEBOUNCE = 180;

/** Message holding the default heading of each settings section. */
export const SECTION_LABEL_MESSAGES: Record<
  SettingsSectionKey,
  keyof AkariMessages
> = {
  color: "settingsColor",
  variant: "settingsVariant",
  contrast: "settingsContrast",
  motion: "settingsMotion",
  direction: "settingsDirection",
  textSize: "settingsTextSize",
};

/** Name and icon of each appearance mode, for the appearance button. */
export const SCHEME_OPTIONS: Readonly<
  Record<AkariColorScheme, { message: keyof AkariMessages; icon: string }>
> = {
  auto: { message: "schemeAuto", icon: "brightness_auto" },
  light: { message: "schemeLight", icon: "light_mode" },
  dark: { message: "schemeDark", icon: "dark_mode" },
  time: { message: "schemeTime", icon: "schedule" },
};
