import { expect, it } from "vitest";
import { signalColor, signalFrame, columns, rows } from "./signalFrames";

const count = (pixels: Uint8Array) => pixels.filter(Boolean).length;

it("fills the printer rails before cutting a check out of a lit disc", () => {
  const start = signalFrame("printing", 0);
  const middle = signalFrame("printing", 0.55);
  const full = signalFrame("printing", 1.15);
  expect(count(start)).toBeLessThan(count(middle));
  expect(count(middle)).toBeLessThan(count(full));
  const stamp = signalFrame("printed", 0.5);
  expect(stamp[12 * columns + 12]).toBeGreaterThan(0);
  expect(stamp[17 * columns + 20]).toBe(0);
  expect(stamp[0]).toBe(0);
});

it("lights successive banks on key presses and clears after four", () => {
  const one = signalFrame("typing", 0.2, 1);
  const four = signalFrame("typing", 0.2, 4);
  expect(count(four)).toBeGreaterThan(count(one) * 2);
  expect(signalFrame("typing", 0.2, 5)).toEqual(one);
});

it("runs the boot display through the same rails, banks and acceptance stamp", () => {
  expect(signalFrame("booting", 0)).toEqual(signalFrame("printing", 0));
  expect(signalFrame("booting", 1.5)).toEqual(signalFrame("typing", 0.2, 4));
  expect(signalFrame("booting", 2.25)).toEqual(signalFrame("printed", 0.5));
});

it("animates the waveform, distinguishes errors and blanks every pixel when off", () => {
  expect(signalFrame("idle", 0)).not.toEqual(signalFrame("idle", 0.4));
  expect(signalFrame("error", 0.5)).not.toEqual(signalFrame("printed", 0.5));
  expect(signalFrame("off", 0.5)).toEqual(new Uint8Array(columns * rows));
});

it("assigns distinct LED phosphor colors to check marks, errors, printing, typing, idle, and boot phases", () => {
  // Check mark acceptance states glow emerald green.
  expect(signalColor("printed", 0.3).tone).toBe("green");
  expect(signalColor("navigating", 0.35).tone).toBe("green");
  expect(signalColor("booting", 1.9).tone).toBe("green");

  // Error cross glows crimson red; idle waveform glows cyan; typing & printing glow amber.
  expect(signalColor("error", 0.3).tone).toBe("red");
  expect(signalColor("idle", 0.3).tone).toBe("cyan");
  expect(signalColor("typing", 0.1).tone).toBe("amber");
  expect(signalColor("printing", 0.5).tone).toBe("amber");
  expect(signalColor("off", 0).tone).toBe("off");

  // Multi-stage boot & navigation transition colors cleanly across phases.
  expect(signalColor("booting", 0.3).tone).toBe("amber");
  expect(signalColor("booting", 1.2).tone).toBe("cyan");
  expect(signalColor("navigating", 0.1).tone).toBe("cyan");

  // Distinct hex colors for green check vs red error vs cyan idle.
  expect(signalColor("printed", 0.3).outer).not.toBe(signalColor("error", 0.3).outer);
  expect(signalColor("idle", 0.3).outer).not.toBe(signalColor("error", 0.3).outer);
});
