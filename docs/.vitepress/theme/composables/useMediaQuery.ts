import { onMounted, onUnmounted, ref, type Ref } from "vue";

/**
 * Tracks a media query, starting as `false`.
 *
 * The server cannot know the viewport, so the first client render matches the
 * server's. The real value lands on mount, before the reader can see anything
 * that depends on it: the surfaces it gates are either off screen or hidden
 * behind a drawer that has not been opened yet.
 */
export function useMediaQuery(query: string): Ref<boolean> {
  const matches = ref(false);
  let list: MediaQueryList | undefined;

  const update = (): void => {
    matches.value = list?.matches ?? false;
  };

  onMounted(() => {
    list = window.matchMedia(query);
    update();
    list.addEventListener("change", update);
  });

  onUnmounted(() => {
    list?.removeEventListener("change", update);
  });

  return matches;
}
