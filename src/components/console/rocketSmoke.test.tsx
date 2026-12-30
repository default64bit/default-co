import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BootSequenceOverlay } from "./BootSequenceOverlay";
import { createSmokeSim, renderSmokeSim, stepSmokeSim } from "./rocketSmoke";

function seededRandom(seed = 42) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

describe("rocketSmoke procedural boot plume", () => {
  it("spawns pre-ignition wisps during loading, dense floor-deflected billows on liftoff, and dissipates smoothly during logo reveal", () => {
    const sim = createSmokeSim();
    const rand = seededRandom(7);

    // Pre-ignition build-up
    for (let i = 0; i < 10; i++) {
      stepSmokeSim(sim, 0.03, 640, 380, "loading", 80, { x: 320, y: 185 }, rand);
    }
    expect(sim.puffs.length).toBeGreaterThan(0);
    expect(sim.padGlow).toBeGreaterThan(0.1);

    // Main-engine liftoff generates dense multi-layer exhaust & sparks
    const beforeLiftoff = sim.puffs.length;
    for (let i = 0; i < 18; i++) {
      stepSmokeSim(sim, 0.03, 640, 380, "liftoff", 100, { x: 320, y: 185 - i * 10 }, rand);
    }
    expect(sim.puffs.length).toBeGreaterThan(beforeLiftoff);
    expect(new Set(sim.puffs.map((p) => p.layer)).size).toBe(3);
    expect(sim.sparks.length).toBeGreaterThan(0);

    // Switching to logo keeps remaining smoke drifting & dissipating (no sudden empty cut)
    stepSmokeSim(sim, 0.03, 640, 380, "logo", 100, null, rand);
    const duringLogo = sim.puffs.length;
    expect(duringLogo).toBeGreaterThan(0);

    // Over time in done phase, smoke clears completely
    for (let i = 0; i < 60; i++) {
      stepSmokeSim(sim, 0.04, 640, 380, "done", 100, null, rand);
    }
    expect(sim.puffs.length).toBe(0);
    expect(sim.sparks.length).toBe(0);
  });

  it("keeps the smoke canvas mounted across liftoff -> logo transitions and omits it under reduced motion", () => {
    const { rerender } = render(
      <BootSequenceOverlay
        bootPhase="liftoff"
        bootProgress={100}
        reducedMotion={false}
        onSkip={() => {}}
      />,
    );
    expect(screen.getByTestId("boot-smoke-canvas")).toBeInTheDocument();

    rerender(
      <BootSequenceOverlay
        bootPhase="logo"
        bootProgress={100}
        reducedMotion={false}
        onSkip={() => {}}
      />,
    );
    expect(screen.getByTestId("boot-smoke-canvas")).toBeInTheDocument();

    rerender(
      <BootSequenceOverlay
        bootPhase="liftoff"
        bootProgress={100}
        reducedMotion
        onSkip={() => {}}
      />,
    );
    expect(screen.queryByTestId("boot-smoke-canvas")).not.toBeInTheDocument();
  });

  it("renders rocket fire and smoke strictly as black-and-white monochrome ASCII glyphs", () => {
    const sim = createSmokeSim();
    const rand = seededRandom(11);
    const nozzle = { x: 320, y: 185 };

    for (let i = 0; i < 12; i++) {
      stepSmokeSim(sim, 0.03, 640, 380, "liftoff", 100, nozzle, rand);
    }

    const drawnGlyphs: Array<{ glyph: string; fillStyle: string }> = [];
    const ctx = {
      font: "",
      textAlign: "",
      textBaseline: "",
      fillStyle: "",
      clearRect: vi.fn(),
      fillText: vi.fn(function (this: { fillStyle: string }, glyph: string) {
        drawnGlyphs.push({ glyph, fillStyle: this.fillStyle });
      }),
    } as unknown as CanvasRenderingContext2D;

    renderSmokeSim(ctx, sim, 640, 380, "liftoff", 100, "monospace", nozzle);

    expect(drawnGlyphs.length).toBeGreaterThan(30);
    for (const { glyph, fillStyle } of drawnGlyphs) {
      expect(glyph.length).toBe(1);
      expect(glyph.charCodeAt(0)).toBeGreaterThanOrEqual(33);
      expect(glyph.charCodeAt(0)).toBeLessThanOrEqual(126);
      const match = /^rgba\((\d+), (\d+), (\d+), [\d.]+\)$/.exec(fillStyle);
      expect(match).not.toBeNull();
      expect(match![1]).toBe(match![2]);
      expect(match![2]).toBe(match![3]);
    }
  });
});
