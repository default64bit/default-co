import type { PrinterState } from "@/lib/console/types";

export const RECEIPT_HEIGHT = 207;
export const RECEIPT_DROP_DURATION_S = 0.58;
export const RECEIPT_RELOAD_DELAY_S = 0.08;
export const RECEIPT_RELOAD_DURATION_S = 0.44;

export interface ReceiptPoseInput {
  printerState: PrinterState;
  elapsedSeconds: number;
  reloading: boolean;
  mobile: boolean;
  reducedMotion: boolean;
  /** Optional starting feed length if printing begins mid-reload. */
  startFed?: number;
}

export interface ReceiptPose {
  /** Exposed paper length emerging from the thermal slot (0..207). */
  fed: number;
  /** Horizontal drift in artboard units. */
  posX: number;
  /** Vertical drop offset in artboard units (negative = down). */
  posY: number;
  /** Pitch rotation (radians) as paper catches air. */
  rotX: number;
  /** Yaw twist (radians) for lightweight 3D leaf flutter. */
  rotY: number;
  /** Roll tilt (radians) as paper sways side to side. */
  rotZ: number;
  /** Dynamic flutter intensity (0..1) applied to mesh vertex wave & corner twist. */
  flutter: number;
  /** Material opacity (0..1). */
  opacity: number;
  /** Whether the animation loop should keep requesting frames. */
  animating: boolean;
}

export function receiptRestFed(mobile: boolean): number {
  return mobile ? 116 : 88;
}

function clamp01(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const inv = 1 - clamp01(t);
  return 1 - inv * inv * inv;
}

export function sampleReceiptPose({
  printerState,
  elapsedSeconds,
  reloading,
  mobile,
  reducedMotion,
  startFed,
}: ReceiptPoseInput): ReceiptPose {
  const t = Math.max(0, elapsedSeconds);
  const rest = receiptRestFed(mobile);

  if (printerState === "dropping") {
    if (reducedMotion) {
      return {
        fed: RECEIPT_HEIGHT,
        posX: 0,
        posY: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        flutter: 0,
        opacity: 1,
        animating: false,
      };
    }

    const drop = clamp01(t / RECEIPT_DROP_DURATION_S);
    // Crisp tear-off detachment followed by lightweight air-drag gravity acceleration.
    const detach = smoothstep(0, 0.16, drop);
    const posY = -(18 * detach + 340 * Math.pow(drop, 2.15));
    // Gentle S-curve lateral sway as thin paper catches air on the way down.
    const posX = 16 * Math.sin(drop * Math.PI * 1.45) * detach + 24 * drop * drop;
    // Asymmetric 3D tumble: pitches forward, yaws gently, rocks side-to-side.
    const rotX = 0.22 * Math.sin(drop * Math.PI * 0.9) + 0.62 * drop * drop;
    const rotY = 0.34 * Math.sin(drop * Math.PI * 1.65) * detach;
    const rotZ = -0.22 * Math.sin(drop * Math.PI * 1.15) - 0.18 * drop;
    const flutter = smoothstep(0.04, 0.35, drop) * (1 - 0.25 * drop);
    const opacity = 1 - smoothstep(0.62, 1, drop);

    return {
      fed: RECEIPT_HEIGHT,
      posX,
      posY,
      rotX,
      rotY,
      rotZ,
      flutter,
      opacity,
      animating: drop < 1,
    };
  }

  if (printerState === "printing") {
    const baseFed = startFed !== undefined ? Math.min(rest, Math.max(0, startFed)) : rest;
    const progress = reducedMotion ? 1 : clamp01(Math.floor(t * 30) / 35);
    const fed = baseFed + (RECEIPT_HEIGHT - baseFed) * progress;
    return {
      fed,
      posX: 0,
      posY: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      flutter: 0,
      opacity: 1,
      animating: !reducedMotion && progress < 1,
    };
  }

  if (printerState === "printed") {
    return {
      fed: RECEIPT_HEIGHT,
      posX: 0,
      posY: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      flutter: 0,
      opacity: 1,
      animating: false,
    };
  }

  // printerState === "ready"
  if (reloading && !reducedMotion) {
    if (t < RECEIPT_RELOAD_DELAY_S) {
      return {
        fed: 0,
        posX: 0,
        posY: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        flutter: 0,
        opacity: 0,
        animating: true,
      };
    }

    const raw = clamp01((t - RECEIPT_RELOAD_DELAY_S) / RECEIPT_RELOAD_DURATION_S);
    // Subtle stepper-motor blend with smooth deceleration as the fresh receipt emerges from the slot.
    const stepped = Math.floor(raw * 22) / 22;
    const smooth = easeOutCubic(raw);
    const progress = raw >= 1 ? 1 : smooth * 0.72 + easeOutCubic(stepped) * 0.28;
    const fed = rest * progress;

    return {
      fed,
      posX: 0,
      posY: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      flutter: 0,
      opacity: fed > 0.5 ? 1 : 0,
      animating: raw < 1,
    };
  }

  return {
    fed: rest,
    posX: 0,
    posY: 0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    flutter: 0,
    opacity: 1,
    animating: false,
  };
}
