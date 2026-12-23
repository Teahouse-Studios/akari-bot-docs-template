import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const configureGpuDetector = vi.fn();
const getGpuTier = vi.fn();
const resetGpuTierCache = vi.fn();

vi.mock("akari-ui-components/gpu", () => ({
  configureGpuDetector,
  getGpuTier,
  resetGpuTierCache,
}));

type DatasetTarget = { documentElement: { dataset: Record<string, string> } };

function setDocument(): DatasetTarget {
  const target: DatasetTarget = { documentElement: { dataset: {} } };
  vi.stubGlobal("document", target);
  return target;
}

describe("gpu tier", () => {
  beforeEach(() => {
    vi.resetModules();
    configureGpuDetector.mockReset();
    getGpuTier.mockReset();
    resetGpuTierCache.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("stores the detected tier and disables expensive effects for BAD devices", async () => {
    const target = setDocument();
    getGpuTier.mockResolvedValue({ tier: "BAD", reason: "Software renderer" });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const { getAkariGpuTier, hasAkariGpu } = await import("../docs/.vitepress/theme/gpu-tier");

    await expect(getAkariGpuTier()).resolves.toEqual({ tier: "BAD", reason: "Software renderer" });
    expect(configureGpuDetector).toHaveBeenCalledWith({ datasetKey: "akariGpuTier" });
    expect(target.documentElement.dataset.akariGpuTier).toBe("bad");
    await expect(hasAkariGpu()).resolves.toBe(false);
    expect(getGpuTier).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      "[akari] No usable GPU detected (Software renderer); expensive WebGL effects are disabled and the wall falls back to its CSS gradient.",
    );
  });

  it("keeps WebGL enabled when detection fails", async () => {
    setDocument();
    getGpuTier.mockRejectedValue(new Error("GPU detection unavailable"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const { hasAkariGpu } = await import("../docs/.vitepress/theme/gpu-tier");

    await expect(hasAkariGpu()).resolves.toBe(true);
    expect(warn).toHaveBeenCalledWith(
      "[akari] GPU detection failed, keeping WebGL enabled.",
      expect.any(Error),
    );
  });
});
