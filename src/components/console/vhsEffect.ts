export interface VhsScheduleConfig {
  /** Minimum calm delay before the first burst after power-on (ms). */
  initialDelayMinMs: number;
  /** Maximum calm delay before the first burst after power-on (ms). */
  initialDelayMaxMs: number;
  /** Minimum calm reading interval between bursts (ms). */
  cooldownMinMs: number;
  /** Maximum calm reading interval between bursts (ms). */
  cooldownMaxMs: number;
  /** Minimum total duration of a single VHS burst (ms). */
  burstMinMs: number;
  /** Maximum total duration of a single VHS burst (ms). */
  burstMaxMs: number;
  /** Minimum peak intensity of a burst (0..1). */
  intensityMin: number;
  /** Maximum peak intensity of a burst (0..1). */
  intensityMax: number;
}

export interface VhsBurst {
  /** Start timestamp (ms, same clock as performance.now()). */
  startMs: number;
  /** Total burst duration (ms). */
  durationMs: number;
  /** Peak intensity (0..1). */
  peakIntensity: number;
  /** Random phase seed so each burst has a unique crease & jitter pattern. */
  seed: number;
  /** Playback speed multiplier for organic worn-tape feel. */
  speed: number;
}

export interface VhsSample {
  /** Whether a VHS burst is currently active. */
  active: boolean;
  /** Overall VHS intensity (0..1), smoothly enveloped with analog tape flutter. */
  intensity: number;
  /** Normalized progress within the burst (0..1). */
  progress: number;
  /** Animated tape time in seconds (offset by burst seed). */
  tapeTime: number;
  /** Travelling crease noise scalar (matches Canvas UI VHS shader noise). */
  creaseNoise: number;
  /** Subtle horizontal DOM tracking shift in CSS pixels. */
  shiftX: number;
  /** Subtle horizontal DOM skew in degrees. */
  skewX: number;
  /** Subtle RGB chromatic aberration offset in CSS pixels. */
  chromaPx: number;
}

export const DEFAULT_VHS_CONFIG: VhsScheduleConfig = {
  initialDelayMinMs: 5_500,
  initialDelayMaxMs: 11_000,
  cooldownMinMs: 12_000,
  cooldownMaxMs: 26_000,
  burstMinMs: 1_100,
  burstMaxMs: 2_400,
  intensityMin: 0.48,
  intensityMax: 0.88,
};

export const IDLE_VHS_SAMPLE: VhsSample = Object.freeze({
  active: false,
  intensity: 0,
  progress: 0,
  tapeTime: 0,
  creaseNoise: 0,
  shiftX: 0,
  skewX: 0,
  chromaPx: 0,
});

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function lerp(min: number, max: number, t: number): number {
  return min + (max - min) * clamp(t, 0, 1);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function fract(x: number): number {
  return x - Math.floor(x);
}

function hash2(x: number, y: number): number {
  return fract(Math.sin(x * 89.44 + y * 19.36) * 22189.22);
}

function iHashCpu(vx: number, vy: number, r: number): number {
  const fx = Math.floor(vx * r);
  const fy = Math.floor(vy * r);
  const h00 = hash2(fx / r, fy / r);
  const h10 = hash2((fx + 1) / r, fy / r);
  const h01 = hash2(fx / r, (fy + 1) / r);
  const h11 = hash2((fx + 1) / r, (fy + 1) / r);
  const ix = smoothstep(0, 1, fract(vx * r));
  const iy = smoothstep(0, 1, fract(vy * r));
  return (h00 * (1 - ix) + h10 * ix) * (1 - iy) + (h01 * (1 - ix) + h11 * ix) * iy;
}

// Multi-octave value noise ported from Canvas UI's VHS shader for travelling crease modulation.
function noiseCpu(vx: number, vy: number): number {
  let sum = 0;
  let s = 2;
  for (let i = 1; i < 7; i++) {
    sum += iHashCpu(vx + i, vy + i, 2 * s) / s;
    s *= 2;
  }
  return sum;
}

export function resolveVhsConfig(overrides?: Partial<VhsScheduleConfig>): VhsScheduleConfig {
  return overrides ? { ...DEFAULT_VHS_CONFIG, ...overrides } : DEFAULT_VHS_CONFIG;
}

export function nextVhsDelayMs(
  isInitial: boolean,
  random: () => number = Math.random,
  config: VhsScheduleConfig = DEFAULT_VHS_CONFIG,
): number {
  const min = isInitial ? config.initialDelayMinMs : config.cooldownMinMs;
  const max = isInitial ? config.initialDelayMaxMs : config.cooldownMaxMs;
  return Math.round(lerp(min, max, random()));
}

export function createVhsBurst(
  startMs: number,
  random: () => number = Math.random,
  config: VhsScheduleConfig = DEFAULT_VHS_CONFIG,
): VhsBurst {
  const durationMs = Math.round(lerp(config.burstMinMs, config.burstMaxMs, random()));
  const peakIntensity = lerp(config.intensityMin, config.intensityMax, random());
  const seed = lerp(3.7, 947.3, random());
  const speed = lerp(0.85, 1.35, random());
  return { startMs, durationMs, peakIntensity, seed, speed };
}

export function sampleVhsBurst(burst: VhsBurst | null, nowMs: number): VhsSample {
  if (!burst || burst.durationMs <= 0) return IDLE_VHS_SAMPLE;
  const elapsedMs = nowMs - burst.startMs;
  if (elapsedMs < 0 || elapsedMs >= burst.durationMs) return IDLE_VHS_SAMPLE;

  const progress = elapsedMs / burst.durationMs;
  const attack = smoothstep(0, 0.16, progress);
  const release = 1 - smoothstep(0.72, 1.0, progress);
  const envelope = attack * release;

  const tapeTime = burst.seed + (elapsedMs / 1000) * burst.speed;
  const flutter =
    0.76 +
    0.18 * Math.sin(tapeTime * 11.5) +
    0.06 * Math.sin(tapeTime * 27.3 + burst.seed);
  const intensity = clamp(burst.peakIntensity * envelope * flutter, 0, 1);

  if (intensity <= 0.001) {
    return {
      active: true,
      intensity: 0.002,
      progress,
      tapeTime,
      creaseNoise: noiseCpu(tapeTime, tapeTime),
      shiftX: 0,
      skewX: 0,
      chromaPx: 0,
    };
  }

  const creaseNoise = noiseCpu(tapeTime, tapeTime);
  const wave = (noiseCpu(tapeTime * 0.7, burst.seed * 0.13) - 0.5) * 2;
  const jitter = (hash2(Math.floor(tapeTime * 24), burst.seed) - 0.5) * 2;

  const shiftX = clamp((wave * 1.15 + jitter * 0.75) * intensity, -2.2, 2.2);
  const skewX = clamp((wave * 0.24 + jitter * 0.16) * intensity, -0.42, 0.42);
  const chromaPx = clamp(
    (1.35 + 1.05 * Math.abs(wave) + 0.45 * Math.abs(jitter)) * intensity,
    0,
    2.6,
  );

  return {
    active: true,
    intensity,
    progress,
    tapeTime,
    creaseNoise,
    shiftX,
    skewX,
    chromaPx,
  };
}
