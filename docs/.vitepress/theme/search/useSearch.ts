import type { AkariMotionScheme } from "akari-ui-components/motion";
import {
  provideSearch,
  useSearch,
  type AkariSearchApi,
  type AkariSearchTriggerRole,
} from "akari-ui-components/search";
import { useData, useRouter, withBase } from "vitepress";
import type { ComputedRef } from "vue";

import type { ResolvedAkariThemeConfig } from "../types";
import { createSearchBackend, describeSearchError } from "./backends";
import type { AkariSearchBackend } from "./types";

const EXTERNAL_HREF_RE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

export function provideAkariSearch(
  config: ComputedRef<ResolvedAkariThemeConfig>,
  motion?: () => AkariMotionScheme,
): AkariSearchApi {
  const { site, lang, localeIndex } = useData();
  const router = useRouter();

  const backends = new Map<string, AkariSearchBackend>();

  function currentBackend(): AkariSearchBackend {
    const backendConfig = config.value.search.backend;
    const key = JSON.stringify(backendConfig);
    let backend = backends.get(key);

    if (!backend) {
      backend = createSearchBackend(backendConfig, {
        base: site.value.base ?? "/",
      });
      backends.set(key, backend);
    }

    return backend;
  }

  return provideSearch({
    search: (query, context) =>
      currentBackend().search(query, {
        limit: context.limit,
        signal: context.signal,
        lang: lang.value,
        locale: localeIndex.value,
      }),
    enabled: () => config.value.search.enabled,
    placeholder: () => config.value.search.placeholder,
    shortcut: () => config.value.search.shortcut || false,
    maxResults: () => config.value.search.maxResults,
    debounce: () => config.value.search.debounce,
    motion: motion ?? (() => "expressive"),
    resolveHref: (href) =>
      EXTERNAL_HREF_RE.test(href) ? href : withBase(href),
    navigate: (resolvedHref) => {
      if (EXTERNAL_HREF_RE.test(resolvedHref)) {
        window.open(resolvedHref, "_blank", "noopener,noreferrer");
        return;
      }
      void router.go(resolvedHref);
    },
    formatError: (cause) => describeSearchError(cause, config.value.messages),
  });
}

export {
  useSearch as useAkariSearch,
  type AkariSearchApi,
  type AkariSearchTriggerRole,
};
