<script setup lang="ts">
import { computed } from "vue";
import { useData, useRouter } from "vitepress";
import { PagePager, type PagePagerItem } from "akari-ui-components/reading";

import { useAkariConfig } from "../../composables/useAkariConfig";
import { useSidebar } from "../../composables/useSidebar";
import { isExternalLink, pageLink } from "../../sidebar";

const config = useAkariConfig();
const { site } = useData();
const { prevNext } = useSidebar();
const router = useRouter();

function toPagerItem(
  item: { text: string; link?: string } | undefined,
): PagePagerItem | null {
  if (!item?.link) return null;
  return {
    text: item.text,
    link: isExternalLink(item.link)
      ? item.link
      : pageLink(item.link, site.value.cleanUrls),
  };
}

const prev = computed(() =>
  config.value.footer.showPrevNext ? toPagerItem(prevNext.value.prev) : null,
);
const next = computed(() =>
  config.value.footer.showPrevNext ? toPagerItem(prevNext.value.next) : null,
);

function onNavigate(href: string): void {
  void router.go(href);
}
</script>

<template>
  <PagePager :prev="prev" :next="next" :navigate="onNavigate" />
</template>
