import { describe, expect, it } from "vitest";
import {
  RECEIPT_DROP_DURATION_S,
  RECEIPT_HEIGHT,
  RECEIPT_RELOAD_DELAY_S,
  RECEIPT_RELOAD_DURATION_S,
  receiptRestFed,
  sampleReceiptPose,
} from "./receiptMotion";

describe("receiptMotion — CV receipt feed, flutter fall, and slot-emerge reset", () => {
  it("rests at the steady exposed length on initial idle without animating", () => {
    const desktop = sampleReceiptPose({
      printerState: "ready",
      elapsedSeconds: 0,
      reloading: false,
      mobile: false,
      reducedMotion: false,
    });
    expect(desktop.fed).toBe(receiptRestFed(false));
    expect(desktop.opacity).toBe(1);
    expect(desktop.posY).toBe(0);
    expect(desktop.animating).toBe(false);

    const mobile = sampleReceiptPose({
      printerState: "ready",
      elapsedSeconds: 0,
      reloading: false,
      mobile: true,
      reducedMotion: false,
    });
    expect(mobile.fed).toBe(receiptRestFed(true));
  });

  it("feeds monotonically from resting length to full receipt height while printing", () => {
    const start = sampleReceiptPose({
      printerState: "printing",
      elapsedSeconds: 0,
      reloading: false,
      mobile: false,
      reducedMotion: false,
    });
    const mid = sampleReceiptPose({
      printerState: "printing",
      elapsedSeconds: 0.55,
      reloading: false,
      mobile: false,
      reducedMotion: false,
    });
    const done = sampleReceiptPose({
      printerState: "printing",
      elapsedSeconds: 1.4,
      reloading: false,
      mobile: false,
      reducedMotion: false,
    });

    expect(start.fed).toBe(receiptRestFed(false));
    expect(mid.fed).toBeGreaterThan(start.fed);
    expect(mid.fed).toBeLessThan(RECEIPT_HEIGHT);
    expect(mid.animating).toBe(true);
    expect(done.fed).toBe(RECEIPT_HEIGHT);
    expect(done.animating).toBe(false);
  });

  it("falls with accelerating gravity, gentle lateral flutter, 3D tumble, and clean fade-out", () => {
    const early = sampleReceiptPose({
      printerState: "dropping",
      elapsedSeconds: 0.08,
      reloading: false,
      mobile: false,
      reducedMotion: false,
    });
    const mid = sampleReceiptPose({
      printerState: "dropping",
      elapsedSeconds: RECEIPT_DROP_DURATION_S * 0.5,
      reloading: false,
      mobile: false,
      reducedMotion: false,
    });
    const end = sampleReceiptPose({
      printerState: "dropping",
      elapsedSeconds: RECEIPT_DROP_DURATION_S + 0.05,
      reloading: false,
      mobile: false,
      reducedMotion: false,
    });

    expect(early.fed).toBe(RECEIPT_HEIGHT);
    expect(early.posY).toBeLessThan(0);
    expect(mid.posY).toBeLessThan(early.posY * 3);
    expect(end.posY).toBeLessThan(-300);

    // Paper flutters in 3D instead of falling rigidly straight.
    expect(mid.posX).not.toBe(0);
    expect(mid.rotY).not.toBe(0);
    expect(mid.rotX).toBeGreaterThan(0);
    expect(mid.flutter).toBeGreaterThan(0);

    // Stays opaque at detach, fades smoothly to 0 by the end of the drop.
    expect(early.opacity).toBe(1);
    expect(end.opacity).toBe(0);
    expect(end.animating).toBe(false);
  });

  it("re-feeds a fresh receipt smoothly out of the slot after a drop instead of popping in", () => {
    // Brief empty-slot beat right after the old slip falls away.
    const emptySlot = sampleReceiptPose({
      printerState: "ready",
      elapsedSeconds: RECEIPT_RELOAD_DELAY_S * 0.5,
      reloading: true,
      mobile: false,
      reducedMotion: false,
    });
    expect(emptySlot.fed).toBe(0);
    expect(emptySlot.opacity).toBe(0);
    expect(emptySlot.animating).toBe(true);

    // Halfway through reload: emerging from the slot, partially exposed.
    const emerging = sampleReceiptPose({
      printerState: "ready",
      elapsedSeconds: RECEIPT_RELOAD_DELAY_S + RECEIPT_RELOAD_DURATION_S * 0.5,
      reloading: true,
      mobile: false,
      reducedMotion: false,
    });
    expect(emerging.fed).toBeGreaterThan(0);
    expect(emerging.fed).toBeLessThan(receiptRestFed(false));
    expect(emerging.opacity).toBe(1);
    expect(emerging.posY).toBe(0);
    expect(emerging.animating).toBe(true);

    // Completed reload: settled cleanly at resting position.
    const settled = sampleReceiptPose({
      printerState: "ready",
      elapsedSeconds: RECEIPT_RELOAD_DELAY_S + RECEIPT_RELOAD_DURATION_S + 0.05,
      reloading: true,
      mobile: false,
      reducedMotion: false,
    });
    expect(settled.fed).toBe(receiptRestFed(false));
    expect(settled.opacity).toBe(1);
    expect(settled.animating).toBe(false);
  });

  it("snaps cleanly without motion when prefers-reduced-motion is enabled", () => {
    const reloadReduced = sampleReceiptPose({
      printerState: "ready",
      elapsedSeconds: 0.01,
      reloading: true,
      mobile: false,
      reducedMotion: true,
    });
    expect(reloadReduced.fed).toBe(receiptRestFed(false));
    expect(reloadReduced.opacity).toBe(1);
    expect(reloadReduced.animating).toBe(false);

    const dropReduced = sampleReceiptPose({
      printerState: "dropping",
      elapsedSeconds: 0.1,
      reloading: false,
      mobile: false,
      reducedMotion: true,
    });
    expect(dropReduced.animating).toBe(false);
    expect(dropReduced.posY).toBe(0);
  });
});
