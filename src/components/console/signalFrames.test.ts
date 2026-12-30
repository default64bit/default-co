import { expect, it } from "vitest";
import { signalFrame, columns, rows } from "./signalFrames";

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
