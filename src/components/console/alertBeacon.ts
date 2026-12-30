import type { Rect } from "./hardwareLayout";

// Shared angular speed (rad/s) for the single rotating alert beacon so the
// 3D bulb, glass cover, social lenses, CRT glass, and signal monitor stay in phase.
export const ALERT_BEACON_SPEED = 4.6;

export function alertBeaconPhase(nowMs: number): number {
  return (nowMs / 1000) * ALERT_BEACON_SPEED;
}

// Center of the deployed pop-up alert bulb in console artboard coordinates (y-down).
// Negative Y sits above the top edge (y = 0) of the console chassis.
export function alertBulbAnchor(
  rocker: Rect,
  mobile: boolean,
): readonly [x: number, y: number] {
  const x = rocker[0] + rocker[2] / 2;
  const y = mobile ? -18 : -28;
  return [x, y];
}

// Normalized UV coordinates of the single bulb relative to a surface rect.
export function bulbOriginInRect(
  rect: Rect,
  bulb: readonly [x: number, y: number],
): readonly [u: number, v: number] {
  return [(bulb[0] - rect[0]) / rect[2], (bulb[1] - rect[1]) / rect[3]];
}

// A reversible cam travel. The lamp stays unlit until its crown has cleared the case.
export function beaconDeployment(progress: number) {
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const warmup = Math.max(0, Math.min(1, (progress - 0.3) / 0.62));
  return { lift: 48 * (smooth(progress) - 1), light: smooth(warmup) };
}
