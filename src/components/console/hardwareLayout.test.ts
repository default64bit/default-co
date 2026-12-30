import { expect, it } from "vitest";
import { hardwareLayout } from "./hardwareLayout";

it("adds desktop width to the CRT and slides the hardware column intact", () => {
  const original = hardwareLayout(false);
  const wide = hardwareLayout(false, 400);
  expect(wide.width).toBe(original.width + 400);
  expect(wide.height).toBe(original.height);
  expect(wide.screen).toEqual([79, 37, 1080, 662]);
  for (const name of ["Enter", "download", "github", "rocker"] as const) {
    const [x, ...rest] = original.controls[name];
    expect(wide.controls[name]).toEqual([x + 400, ...rest]);
  }
  expect(wide.controls.wheel).toEqual(original.controls.wheel);
  expect(hardwareLayout(true, 400)).toEqual(hardwareLayout(true));
});

it("keeps the enlarged thumbwheel beside the CRT and above the mobile monitor", () => {
  const desktop = hardwareLayout(false);
  const mobile = hardwareLayout(true);
  const [x, , width, height] = desktop.controls.wheel;
  const [, top, length, depth] = mobile.controls.wheel;
  expect(height).toBeGreaterThan(130);
  expect(x + width).toBeLessThan(desktop.screen[0] - 14);
  expect(length).toBeGreaterThan(98);
  expect(top + depth).toBeLessThan(mobile.signal[1]);
  expect(top).toBeGreaterThan(-34);
});

it("seats the thumbwheel shaft on the case edge, with the scale on the outside collar", () => {
  for (const mobile of [false, true]) {
    const {
      controls: {
        wheel: [x, y, w, h],
      },
      dialScale,
      dialMount,
    } = hardwareLayout(mobile);
    const [mountX, mountY] = dialMount;
    expect(mountX).toBe(mobile ? x + w / 2 : 41);
    expect(mountY).toBe(mobile ? 0 : y + h / 2);
    const protrusion = mobile ? mountY - y : mountX - x;
    expect(protrusion).toBeCloseTo((30 + 11) * dialScale);
    expect(mobile ? y + h : x + w).toBeCloseTo(mobile ? mountY : mountX);
  }
});
