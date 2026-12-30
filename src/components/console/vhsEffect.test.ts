import { describe, expect, it } from "vitest";
import {
  DEFAULT_VHS_CONFIG,
  IDLE_VHS_SAMPLE,
  createVhsBurst,
  nextVhsDelayMs,
  sampleVhsBurst,
} from "./vhsEffect";

describe("vhsEffect — random delayed VHS burst scheduling & sampling", () => {
  it("computes bounded random delays for initial wait and inter-burst cooldowns", () => {
    expect(nextVhsDelayMs(true, () => 0)).toBe(DEFAULT_VHS_CONFIG.initialDelayMinMs);
    expect(nextVhsDelayMs(true, () => 1)).toBe(DEFAULT_VHS_CONFIG.initialDelayMaxMs);
    expect(nextVhsDelayMs(true, () => 0.5)).toBe(
      Math.round(
        (DEFAULT_VHS_CONFIG.initialDelayMinMs + DEFAULT_VHS_CONFIG.initialDelayMaxMs) / 2,
      ),
    );

    expect(nextVhsDelayMs(false, () => 0)).toBe(DEFAULT_VHS_CONFIG.cooldownMinMs);
    expect(nextVhsDelayMs(false, () => 1)).toBe(DEFAULT_VHS_CONFIG.cooldownMaxMs);
    expect(DEFAULT_VHS_CONFIG.cooldownMinMs).toBeGreaterThan(DEFAULT_VHS_CONFIG.burstMaxMs * 3);
  });

  it("creates bounded randomized bursts with distinct duration, peak intensity, seed, and speed", () => {
    const low = createVhsBurst(1000, () => 0);
    expect(low.startMs).toBe(1000);
    expect(low.durationMs).toBe(DEFAULT_VHS_CONFIG.burstMinMs);
    expect(low.peakIntensity).toBeCloseTo(DEFAULT_VHS_CONFIG.intensityMin, 5);
    expect(low.speed).toBeGreaterThan(0);

    const high = createVhsBurst(2500, () => 1);
    expect(high.startMs).toBe(2500);
    expect(high.durationMs).toBe(DEFAULT_VHS_CONFIG.burstMaxMs);
    expect(high.peakIntensity).toBeCloseTo(DEFAULT_VHS_CONFIG.intensityMax, 5);
    expect(high.seed).not.toBe(low.seed);
  });

  it("returns the idle sample before a burst starts, after it ends, or when no burst is active", () => {
    const burst = createVhsBurst(10_000, () => 0.5);

    expect(sampleVhsBurst(null, 10_500)).toEqual(IDLE_VHS_SAMPLE);
    expect(sampleVhsBurst(burst, 9_999)).toEqual(IDLE_VHS_SAMPLE);
    expect(sampleVhsBurst(burst, burst.startMs + burst.durationMs)).toEqual(IDLE_VHS_SAMPLE);
    expect(sampleVhsBurst(burst, burst.startMs + burst.durationMs + 500)).toEqual(IDLE_VHS_SAMPLE);
  });

  it("smoothly envelopes intensity, tape noise, and subtle readable DOM offsets mid-burst", () => {
    const burst = createVhsBurst(5_000, () => 0.6);
    const early = sampleVhsBurst(burst, 5_000 + burst.durationMs * 0.04);
    const mid = sampleVhsBurst(burst, 5_000 + burst.durationMs * 0.45);
    const late = sampleVhsBurst(burst, 5_000 + burst.durationMs * 0.96);

    expect(early.active).toBe(true);
    expect(mid.active).toBe(true);
    expect(late.active).toBe(true);

    // Smooth attack & decay envelope: edges stay softer than the middle.
    expect(mid.intensity).toBeGreaterThan(early.intensity);
    expect(mid.intensity).toBeGreaterThan(late.intensity);
    expect(mid.intensity).toBeGreaterThan(0.2);
    expect(mid.intensity).toBeLessThanOrEqual(1);

    // DOM offsets remain subtle enough to preserve reading comfort.
    expect(Math.abs(mid.shiftX)).toBeLessThanOrEqual(2.5);
    expect(Math.abs(mid.skewX)).toBeLessThanOrEqual(0.5);
    expect(mid.chromaPx).toBeGreaterThan(0);
    expect(mid.chromaPx).toBeLessThanOrEqual(3);

    // Crease noise matches bounded value noise.
    expect(mid.creaseNoise).toBeGreaterThanOrEqual(0);
    expect(mid.creaseNoise).toBeLessThanOrEqual(2);
  });
});
