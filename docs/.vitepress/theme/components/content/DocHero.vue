<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { onContentUpdated, useData } from "vitepress";
import {
  FLUID_HERO_TEXTURES,
  FluidWall,
  randomFluidHeroTexture,
  type FluidHeroTexture,
} from "akari-ui-components/fluid";
import { PageHero } from "akari-ui-components/reading";

import { useAkariColorScheme } from "../../composables/useColorScheme";
import { useHero } from "../../composables/useHero";
import { usePagePattern } from "../../composables/usePattern";

const { page } = useData();
const hero = useHero();
const { resolved: scheme } = useAkariColorScheme();
const pattern = usePagePattern();
const fluid = ref<InstanceType<typeof FluidWall> | null>(null);

const useFluidBackdrop = computed(
  () =>
    hero.value != null &&
    (hero.value.backdrop === undefined || hero.value.backdrop === "fluid"),
);

function forwardFluidPointer(event: PointerEvent): void {
  const target = event.target as Element | null;
  if (!target?.closest(".akari-page-hero__text")) return;
  if (target.closest(".akari-doc-hero__fluid")) return;
  const host = fluid.value?.$el;
  if (!(host instanceof HTMLElement)) return;
  host.dispatchEvent(
    new PointerEvent(event.type, {
      clientX: event.clientX,
      clientY: event.clientY,
      pointerType: event.pointerType,
      bubbles: false,
    }),
  );
}

// The server and the hydrating client settle on this per-page pick, so no
// texture swap takes place while the page comes up.
function pageSeed(path: string): number {
  let value = 2166136261;
  for (let index = 0; index < path.length; index += 1) {
    value = Math.imul(value ^ path.charCodeAt(index), 16777619);
  }
  return value >>> 0;
}

const fallbackTexture = computed<FluidHeroTexture>(() => {
  const path = page.value.relativePath || page.value.filePath || page.value.title;
  return FLUID_HERO_TEXTURES[pageSeed(path) % FLUID_HERO_TEXTURES.length]!;
});

// Drawn in the browser only, like the page pattern: each view of a hero gets
// one of the still textures, and reloading the page draws a new one.
const drawnTexture = ref<FluidHeroTexture | null>(null);
const fluidTexture = computed<FluidHeroTexture>(
  () => drawnTexture.value ?? fallbackTexture.value,
);

function drawTexture(): void {
  drawnTexture.value = randomFluidHeroTexture();
}

onMounted(drawTexture);
onContentUpdated(drawTexture);
</script>

<template>
  <PageHero
    v-if="hero"
    :hero="hero"
    :title="page.title"
    :scheme="scheme ?? undefined"
    :pattern="pattern"
    @pointermove="forwardFluidPointer"
    @pointerdown="forwardFluidPointer"
  >
    <template v-if="useFluidBackdrop" #backdrop>
      <FluidWall
        ref="fluid"
        class="akari-doc-hero__fluid"
        height="100%"
        :texture="fluidTexture"
        :texture-opacity="0.35"
        :grid="0"
        :data-texture="fluidTexture"
        aria-hidden="true"
      />
      <span class="akari-doc-hero__light" aria-hidden="true">
        <span class="akari-doc-hero__glow"></span>
      </span>
    </template>
  </PageHero>
</template>

<style scoped>
.akari-doc-hero__fluid.akari-fluid-wall {
  position: absolute;
  inset: 0;
  z-index: -2;
  border-radius: inherit;
}

/* The light's position, taken down from the card (see styles/pattern.css). */
.akari-doc-hero__light,
.akari-doc-hero__glow {
  --akari-light-x: inherit;
  --akari-light-y: inherit;
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  pointer-events: none;
}

.akari-doc-hero__light {
  overflow: hidden;
  opacity: 0;
  transition: opacity var(--md-sys-motion-duration-medium-2, 300ms)
    var(--md-sys-motion-easing-standard, cubic-bezier(0.2, 0, 0, 1));
}

/* Falls off in several steps, for an edge that is never felt. */
.akari-doc-hero__glow {
  background: radial-gradient(
    circle 360px at var(--akari-light-x) var(--akari-light-y),
    color-mix(
        in srgb,
        var(--md-sys-color-primary) var(--akari-pattern-glow),
        transparent
      )
      0%,
    color-mix(
        in srgb,
        var(--md-sys-color-primary) calc(var(--akari-pattern-glow) * 0.75),
        transparent
      )
      25%,
    color-mix(
        in srgb,
        var(--md-sys-color-primary) calc(var(--akari-pattern-glow) * 0.35),
        transparent
      )
      55%,
    color-mix(
        in srgb,
        var(--md-sys-color-primary) calc(var(--akari-pattern-glow) * 0.12),
        transparent
      )
      80%,
    transparent 100%
  );
}

/* Lit only under a mouse or pen (data-akari-hover, see useContentLight). */
:root[data-akari-hover] :deep(.akari-page-hero__text):hover .akari-doc-hero__light {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .akari-doc-hero__light {
    transition: none;
  }
}

@media (forced-colors: active) {
  .akari-doc-hero__light {
    display: none;
  }
}
</style>
