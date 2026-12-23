import { usePointerLight } from "akari-ui-components/motion";
import {
  randomHeroPattern,
  type AkariHeroPatternName,
  type ResolvedHero,
} from "akari-ui-components/reading";
import { onContentUpdated } from "vitepress";
import {
  computed,
  inject,
  onMounted,
  provide,
  ref,
  type ComputedRef,
  type InjectionKey,
  type Ref,
} from "vue";

const patternKey: InjectionKey<ComputedRef<AkariHeroPatternName | null>> =
  Symbol("akari-pattern");

/**
 * The page's hidden pattern: the one its hero names, none if the hero says
 * `none`, and otherwise one drawn at random each time content loads.
 */
export function providePagePattern(
  hero: ComputedRef<ResolvedHero | null>,
): ComputedRef<AkariHeroPatternName | null> {
  const drawn = ref<AkariHeroPatternName | null>(null);

  function draw(): void {
    drawn.value = randomHeroPattern();
  }

  onMounted(draw);
  onContentUpdated(draw);

  const pattern = computed<AkariHeroPatternName | null>(() => {
    const named = hero.value?.pattern;
    if (named === "none") return null;
    return named && named !== "auto" ? named : drawn.value;
  });

  provide(patternKey, pattern);
  return pattern;
}

export function usePagePattern(): ComputedRef<AkariHeroPatternName | null> {
  return inject(
    patternKey,
    computed(() => null),
  );
}

/** Surfaces whose pattern lights up around the pointer. */
const LIT = [
  "[data-akari-lit]",
  '.akari-prose :is(div[class*="language-"], .vp-code-group .tabs, .akari-table, .custom-block, blockquote, .demo-surface)',
].join(", ");

/**
 * Moves the light on patterned surfaces with the pointer using
 * `usePointerLight` from `akari-ui-components/motion`.
 */
export function useContentLight(surface: Ref<HTMLElement | null>): void {
  usePointerLight(surface, { selector: LIT });
}
