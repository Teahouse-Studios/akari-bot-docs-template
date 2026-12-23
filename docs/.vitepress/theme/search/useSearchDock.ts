import {
  provideSearchDock,
  useSearchDock,
  type AkariSearchApi,
  type AkariSearchDockApi,
} from "akari-ui-components/search";
import { onContentUpdated, useRoute, useRouter } from "vitepress";

export function provideAkariSearchDock(
  search: AkariSearchApi,
): AkariSearchDockApi {
  const route = useRoute();
  const router = useRouter();

  return provideSearchDock(search, {
    routePath: () => route.path,
    onBeforeNavigate: (guard) => {
      const prev = router.onBeforePageLoad;
      const next = async (href: string): Promise<void | boolean> => {
        const res = await prev?.(href);
        if (res === false) return false;
        const guardRes = await guard(href);
        if (guardRes === false) return false;
        return res;
      };
      router.onBeforePageLoad = next;
      return () => {
        if (router.onBeforePageLoad === next) {
          router.onBeforePageLoad = prev;
        }
      };
    },
    onContentUpdated: (cb) => onContentUpdated(cb),
    pageSelector: ".akari-doc",
    obstacleSelectors: [".akari-frame__bar", ".akari-page-tabs"],
    homeContainerSelector: ".akari-actions",
    homeSlotAlign: "end",
    motionHostSelector: "m3e-theme",
  });
}

export {
  useSearchDock as useAkariSearchDock,
  type AkariSearchDockApi,
};
