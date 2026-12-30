import type { KeypadKey, SocialChannel } from "@/lib/console/types";

// Figma units, measured from the top of the case. The DOM hit targets and
// the orthographic scene use the same dimensions, including at fractional zoom.
export type Rect = readonly [x: number, y: number, width: number, height: number];

export function bounds([x, y, width, height]: Rect) {
  return {
    left: units(x),
    top: units(y),
    width: units(width),
    height: units(height),
  };
}

export function units(n: number) {
  return `calc(var(--u) * ${n})`;
}

// The inboard edge of the wheel assembly meets the chassis at its silhouette.
export const caseLeft = 41;
export const dialStepDegrees = 33;
export const dialRadius = 42;
export const dialIndexOffset = dialRadius * Math.sin((dialStepDegrees * Math.PI) / 180);

const keypad: Record<KeypadKey, Rect> = {
  Esc: [24, 24, 76, 76],
  Up: [108, 24, 76, 76],
  Clear: [192, 24, 76, 76],
  Left: [24, 108, 76, 76],
  Down: [108, 108, 76, 76],
  Right: [192, 108, 76, 76],
  Enter: [276, 24, 94, 160],
};

// A finger at the edge should depress a long key by the same amount
// as a square one. Share the lever lengths with the printed legends.
export function capTilt([, , width, height]: Rect, scale: number, x: number, y: number) {
  return { x: (x * 76 * scale) / width, y: (y * 76 * scale) / height };
}

export const socialChannels = ["github", "linkedin", "email"] as const;
export type Actuator = KeypadKey | SocialChannel | "download" | "wheel" | "rocker" | "selector";
export function hardwareLayout(mobile: boolean, extraWidth = 0) {
  const extra = mobile ? 0 : extraWidth;
  const scale = mobile ? 274 / 394 : 1;
  const panel: Rect = mobile ? [30, 433, 274, 150] : [797 + extra, 231, 394, 215];
  const printer: Rect = mobile ? panel : [797 + extra, 617, 394, 154];
  const signal: Rect = mobile ? [20, 18, 190, 80] : [801 + extra, 34, 271, 164];
  const rocker: Rect = mobile ? [239, 51, 64, 27] : [1122 + extra, 69, 51, 120];
  const dialScale = mobile ? 0.7 : 1;
  const wheel: Rect = mobile
    ? [36, -caseLeft * dialScale, 118, caseLeft * dialScale]
    : [0, 72, caseLeft, 150];
  const dialMount = mobile
    ? ([wheel[0] + wheel[2] / 2, 0] as const)
    : ([caseLeft, wheel[1] + wheel[3] / 2] as const);
  const screen: Rect = mobile ? [23, 120, 288, 288] : [79, 37, 680 + extra, 662];
  function onPanel([x, y, w, h]: Rect, origin = panel): Rect {
    return [origin[0] + x * scale, origin[1] + y * scale, w * scale, h * scale];
  }
  function social(i: number): Rect {
    return mobile ? [30 + i * 66.5, 604, 53, 53] : [811 + extra + i * 130.5, 481, 100, 100];
  }
  const selector: Rect = [230, 597, 74, 68];
  const download = onPanel([24, 24, 150, mobile ? 115 : 76], printer);
  const controls: Record<Actuator, Rect> = {
    wheel,
    rocker,
    download,
    selector,
    github: social(0),
    linkedin: social(1),
    email: social(2),
    Esc: onPanel(keypad.Esc),
    Clear: onPanel(keypad.Clear),
    Enter: onPanel(keypad.Enter),
    Up: onPanel(keypad.Up),
    Down: onPanel(keypad.Down),
    Left: onPanel(keypad.Left),
    Right: onPanel(keypad.Right),
  };
  return {
    extra,
    dialScale,
    dialMount,
    width: mobile ? 334 : 1268 + extra,
    height: mobile ? 690 : 801,
    panel,
    printer,
    scale,
    signal,
    screen,
    controls,
    slot: onPanel([182, 24, 188, mobile ? 160 : 99], printer),
  };
}
