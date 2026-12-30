import type { BootPhase } from "@/lib/console/types";

export interface SmokeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  growth: number;
  age: number;
  life: number;
  heat: number;
  opacity: number;
  layer: 0 | 1 | 2;
  swirl: number;
  phase: number;
}

export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
}

export interface SmokeSimState {
  puffs: SmokeParticle[];
  sparks: SparkParticle[];
  time: number;
  liftoffElapsed: number;
  padGlow: number;
  spawnCarry: number;
}

// Pure 7-bit ASCII ramps ordered from lightest to densest ink coverage.
const SMOKE_RAMP = " .,:;-=+*x#%@";
const FIRE_CORE_GLYPHS = ["@", "#", "W", "M", "%", "8"];
const FIRE_MID_GLYPHS = ["*", "x", "X", "+", "=", "#"];
const FIRE_EDGE_GLYPHS = [".", ":", ";", "~", "^", "v"];

export function createSmokeSim(): SmokeSimState {
  return {
    puffs: [],
    sparks: [],
    time: 0,
    liftoffElapsed: 0,
    padGlow: 0,
    spawnCarry: 0,
  };
}

/** Matches the rocket's liftoff ease curve so exhaust tracks the nozzle smoothly. */
export function liftoffRocketOffset(elapsedSec: number): number {
  const t = Math.max(0, Math.min(1, elapsedSec / 0.58));
  return t * t * (1.85 - 0.85 * t) * t;
}

function cellHash(col: number, row: number, tick: number): number {
  let n = col * 374761393 + row * 668265263 + tick * 2147483647;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

export function stepSmokeSim(
  sim: SmokeSimState,
  dtSec: number,
  width: number,
  height: number,
  phase: BootPhase,
  bootProgress: number,
  nozzle?: { x: number; y: number } | null,
  rand: () => number = Math.random,
) {
  const dt = Math.min(Math.max(dtSec, 0.001), 0.05);
  sim.time += dt;
  const scale = Math.min(width, height) / 420;
  const centerX = nozzle ? nozzle.x : width * 0.5;
  const baseNozzleY = height * 0.51;
  const floorY = height * 0.91;

  if (phase === "liftoff") {
    sim.liftoffElapsed += dt;
  } else if (phase === "loading") {
    sim.liftoffElapsed = 0;
  }

  const liftNorm = phase === "liftoff" ? liftoffRocketOffset(sim.liftoffElapsed) : 0;
  const nozzleY = nozzle ? nozzle.y : baseNozzleY - liftNorm * height * 0.95;

  const targetGlow =
    phase === "loading"
      ? Math.max(0, (bootProgress - 15) / 85) * 0.48
      : phase === "liftoff"
        ? Math.max(0, 1 - liftNorm * 1.15)
        : 0;
  sim.padGlow += (targetGlow - sim.padGlow) * Math.min(1, dt * 11);

  // 1) Pre-ignition ASCII vent wisps & micro-sparks during loading.
  if (phase === "loading" && bootProgress >= 20) {
    const intensity = (bootProgress - 20) / 80;
    sim.spawnCarry += dt * (18 + intensity * 38);
    while (sim.spawnCarry >= 1) {
      sim.spawnCarry -= 1;
      const side = rand() < 0.5 ? -1 : 1;
      sim.puffs.push({
        x: centerX + (rand() - 0.5) * 14 * scale,
        y: nozzleY + (6 + rand() * 10) * scale,
        vx: side * (24 + rand() * 52) * scale * (0.5 + intensity),
        vy: (30 + rand() * 44) * scale,
        radius: (8 + rand() * 8) * scale,
        growth: (26 + rand() * 22) * scale,
        age: 0,
        life: 0.45 + rand() * 0.35,
        heat: 0.55 + intensity * 0.35,
        opacity: 0.28 + intensity * 0.24,
        layer: rand() < 0.35 ? 0 : 1,
        swirl: side * (1.2 + rand() * 1.6),
        phase: rand() * Math.PI * 2,
      });

      if (rand() < 0.35 * intensity) {
        sim.sparks.push({
          x: centerX + (rand() - 0.5) * 8 * scale,
          y: nozzleY + 4 * scale,
          vx: (rand() - 0.5) * 95 * scale,
          vy: (95 + rand() * 120) * scale,
          size: (1.6 + rand() * 1.5) * Math.max(0.8, scale),
          age: 0,
          life: 0.22 + rand() * 0.25,
        });
      }
    }
  }

  // 2) Full liftoff exhaust, floor-deflected billowing clouds & embers.
  if (phase === "liftoff" && nozzleY > -height * 0.2) {
    const rate = liftNorm < 0.45 ? 165 : 120;
    sim.spawnCarry += dt * rate;
    while (sim.spawnCarry >= 1) {
      sim.spawnCarry -= 1;
      const spread = (rand() - 0.5) * 2;
      const layerRoll = rand();
      const layer: 0 | 1 | 2 = layerRoll < 0.34 ? 0 : layerRoll < 0.8 ? 1 : 2;
      const jetSpeed = (170 + rand() * 210) * scale;

      sim.puffs.push({
        x: centerX + spread * 14 * scale,
        y: nozzleY + (8 + rand() * 16) * scale,
        vx: spread * (38 + rand() * 78) * scale,
        vy: jetSpeed,
        radius: (layer === 0 ? 18 : layer === 1 ? 15 : 10) * scale + rand() * 8 * scale,
        growth: (layer === 0 ? 94 : layer === 1 ? 76 : 54) * scale + rand() * 35 * scale,
        age: 0,
        life: 0.82 + rand() * 0.58,
        heat: layer === 2 ? 0.98 : 0.72 + rand() * 0.25,
        opacity: layer === 0 ? 0.65 : layer === 1 ? 0.58 : 0.48,
        layer,
        swirl: (spread >= 0 ? 1 : -1) * (1.8 + rand() * 2.4),
        phase: rand() * Math.PI * 2,
      });

      // Rolling horizontal pad-deflection clouds near the floor during early liftoff.
      if (liftNorm < 0.55 && rand() < 0.55) {
        const side = rand() < 0.5 ? -1 : 1;
        sim.puffs.push({
          x: centerX + side * (16 + rand() * 44) * scale,
          y: floorY - rand() * 22 * scale,
          vx: side * (145 + rand() * 195) * scale,
          vy: -(32 + rand() * 78) * scale,
          radius: (20 + rand() * 14) * scale,
          growth: (86 + rand() * 56) * scale,
          age: 0,
          life: 0.95 + rand() * 0.55,
          heat: 0.5 + rand() * 0.3,
          opacity: 0.58,
          layer: rand() < 0.45 ? 0 : 1,
          swirl: side * (2.2 + rand() * 2.0),
          phase: rand() * Math.PI * 2,
        });
      }

      if (rand() < 0.42) {
        sim.sparks.push({
          x: centerX + spread * 10 * scale,
          y: nozzleY + (4 + rand() * 10) * scale,
          vx: spread * (65 + rand() * 170) * scale,
          vy: (120 + rand() * 220) * scale,
          size: (1.8 + rand() * 2.2) * Math.max(0.85, scale),
          age: 0,
          life: 0.3 + rand() * 0.42,
        });
      }
    }
  }

  // 3) Integrate smoke puffs with ground deflection, curl turbulence, air drag, and buoyancy.
  const dissipationBoost = phase === "logo" ? 1.15 : phase === "done" ? 1.9 : 1;
  const nextPuffs: SmokeParticle[] = [];
  for (let i = 0; i < sim.puffs.length; i++) {
    const p = sim.puffs[i];
    p.age += dt * dissipationBoost;
    if (p.age >= p.life) continue;

    if (p.y > floorY - p.radius * 0.35) {
      const side = p.x >= centerX ? 1 : -1;
      const pen = Math.min(1, (p.y - (floorY - p.radius * 0.35)) / Math.max(12, p.radius));
      p.vx += side * (220 + Math.abs(p.vy) * 1.15) * dt * (0.4 + pen);
      p.vy = -Math.abs(p.vy) * 0.28 - 38 * scale;
      p.y = Math.min(p.y, floorY + 12 * scale);
    }

    const tNorm = p.age / p.life;
    const drag = Math.exp(-dt * (2.1 + tNorm * 1.4));
    p.vx *= drag;
    p.vy *= drag;
    p.vx += Math.sin(p.phase + p.age * 5.2) * p.swirl * 16 * scale * dt;
    p.vy -= (phase === "logo" || phase === "done" ? 72 : 34) * scale * dt;

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.radius += p.growth * (1 - tNorm * 0.55) * dt;
    p.heat = Math.max(0, p.heat - dt * 1.65);

    nextPuffs.push(p);
  }
  sim.puffs = nextPuffs.length > 260 ? nextPuffs.slice(nextPuffs.length - 260) : nextPuffs;

  // 4) Integrate sparks.
  const nextSparks: SparkParticle[] = [];
  for (let i = 0; i < sim.sparks.length; i++) {
    const s = sim.sparks[i];
    s.age += dt;
    if (s.age >= s.life) continue;

    if (s.y > floorY) {
      const side = s.x >= centerX ? 1 : -1;
      s.y = floorY;
      s.vy = -Math.abs(s.vy) * (0.35 + rand() * 0.25);
      s.vx += side * 95 * scale;
    }

    const drag = Math.exp(-dt * 2.4);
    s.vx *= drag;
    s.vy = s.vy * drag - 45 * scale * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    nextSparks.push(s);
  }
  sim.sparks = nextSparks;
}

export function renderSmokeSim(
  ctx: CanvasRenderingContext2D,
  sim: SmokeSimState,
  width: number,
  height: number,
  phase: BootPhase,
  bootProgress: number,
  fontFamily = "ui-monospace, monospace",
  nozzle?: { x: number; y: number } | null,
) {
  ctx.clearRect(0, 0, width, height);
  if (width <= 0 || height <= 0) return;

  const scale = Math.min(width, height) / 420;
  const cellW = Math.max(7, Math.round(8.5 * Math.max(0.75, scale)));
  const cellH = Math.max(9, Math.round(11.5 * Math.max(0.75, scale)));
  const cols = Math.ceil(width / cellW);
  const rows = Math.ceil(height / cellH);
  const total = cols * rows;

  const smokeField = new Float32Array(total);
  const shadeField = new Float32Array(total);
  const fireField = new Float32Array(total);
  const sparkField = new Float32Array(total);

  const centerX = nozzle ? nozzle.x : width * 0.5;
  const baseNozzleY = height * 0.51;
  const liftNorm = phase === "liftoff" ? liftoffRocketOffset(sim.liftoffElapsed) : 0;
  const nozzleY = nozzle ? nozzle.y : baseNozzleY - liftNorm * height * 0.95;

  // 1) Rasterize smoke puffs into the ASCII density & self-shadow fields
  for (let i = 0; i < sim.puffs.length; i++) {
    const p = sim.puffs[i];
    const t = p.age / p.life;
    const fadeIn = Math.min(1, t / 0.14);
    const fadeOut = Math.pow(Math.max(0, 1 - t), 1.3);
    const strength = p.opacity * fadeIn * fadeOut;
    if (strength <= 0.01) continue;

    const r = p.radius;
    const minCol = Math.max(0, Math.floor((p.x - r) / cellW));
    const maxCol = Math.min(cols - 1, Math.ceil((p.x + r) / cellW));
    const minRow = Math.max(0, Math.floor((p.y - r) / cellH));
    const maxRow = Math.min(rows - 1, Math.ceil((p.y + r) / cellH));
    const invR = 1 / Math.max(1, r);

    for (let row = minRow; row <= maxRow; row++) {
      const cy = (row + 0.5) * cellH;
      const dy = (cy - p.y) * invR;
      const dy2 = dy * dy;
      if (dy2 >= 1) continue;
      const rowOffset = row * cols;

      for (let col = minCol; col <= maxCol; col++) {
        const cx = (col + 0.5) * cellW;
        const dx = (cx - p.x) * invR;
        const d2 = dx * dx + dy2;
        if (d2 >= 1) continue;

        const falloff = (1 - d2) * (1 - d2);
        const idx = rowOffset + col;
        const contribution = strength * falloff * (p.layer === 0 ? 0.85 : p.layer === 1 ? 1.05 : 1.25);
        smokeField[idx] += contribution;

        // Brighter on upper/inner edges facing the nozzle, darker on outer undersides.
        const topBias = Math.max(0, 0.65 - dy * 0.45);
        const lum = (p.layer === 0 ? 0.42 : p.layer === 1 ? 0.72 : 0.96) * topBias + p.heat * 0.35;
        shadeField[idx] = Math.max(shadeField[idx], lum);
      }
    }
  }

  // 2) Rasterize flickering ASCII rocket fire cone strictly at and below nozzleY
  const fireActive =
    (phase === "loading" && bootProgress >= 18) ||
    (phase === "liftoff" && nozzleY > -height * 0.25);

  if (fireActive) {
    const power =
      phase === "liftoff" ? 1 : Math.max(0.22, (bootProgress - 15) / 85);
    const t = sim.time;
    const flicker = 0.86 + 0.18 * Math.sin(t * 54) + 0.08 * Math.cos(t * 89);
    const plumeLen = (phase === "liftoff" ? 116 : 48 * power) * scale * flicker;
    const topHalfW = (phase === "liftoff" ? 13 : 9.5 * power) * scale;
    const bulgeHalfW = topHalfW * 1.45;
    const sway = Math.sin(t * 44) * 3.2 * scale * power;

    const minRow = Math.max(0, Math.floor(nozzleY / cellH));
    const maxRow = Math.min(rows - 1, Math.ceil((nozzleY + plumeLen) / cellH));
    const minCol = Math.max(0, Math.floor((centerX - bulgeHalfW * 1.4) / cellW));
    const maxCol = Math.min(cols - 1, Math.ceil((centerX + bulgeHalfW * 1.4) / cellW));

    for (let row = minRow; row <= maxRow; row++) {
      const cy = (row + 0.5) * cellH;
      if (cy < nozzleY - cellH * 0.15) continue;
      const u = (cy - nozzleY) / Math.max(1, plumeLen);
      if (u < 0 || u > 1) continue;

      // Tapered rocket exhaust envelope: widens slightly below nozzle bell, tapers to flickering tip.
      const env =
        u < 0.26
          ? topHalfW + (bulgeHalfW - topHalfW) * (u / 0.26)
          : bulgeHalfW * Math.pow(Math.max(0, 1 - (u - 0.26) / 0.74), 0.78);
      const centerAtY = centerX + sway * u * u + Math.sin(t * 62 - u * 9) * 1.8 * scale * u;
      // Subtle supersonic Mach shock diamond pulses inside the liftoff flame stream.
      const shockBoost =
        phase === "liftoff" ? 0.18 * Math.max(0, Math.cos((u * 3.4 - 0.35) * Math.PI * 2)) : 0;
      const rowOffset = row * cols;

      for (let col = minCol; col <= maxCol; col++) {
        const cx = (col + 0.5) * cellW;
        const dist = Math.abs(cx - centerAtY) / Math.max(1, env);
        if (dist >= 1.15) continue;

        const jitter = (cellHash(col, row, Math.floor(t * 24)) - 0.5) * 0.26;
        const radial = Math.max(0, 1 - dist * dist);
        const longitudinal = Math.pow(Math.max(0, 1 - u * 0.92), 0.7);
        const energy = (radial * longitudinal + shockBoost * radial + jitter * 0.35) * power;
        if (energy > 0.08) {
          fireField[rowOffset + col] = Math.max(fireField[rowOffset + col], energy);
        }
      }
    }
  }

  // 3) Rasterize crisp ASCII embers/sparks
  for (let i = 0; i < sim.sparks.length; i++) {
    const s = sim.sparks[i];
    const alpha = Math.pow(Math.max(0, 1 - s.age / s.life), 1.3);
    if (alpha <= 0.08) continue;
    const col = Math.floor(s.x / cellW);
    const row = Math.floor(s.y / cellH);
    if (col >= 0 && col < cols && row >= 0 && row < rows) {
      sparkField[row * cols + col] = Math.max(sparkField[row * cols + col], alpha);
    }
  }

  // 4) Render the monochrome black-and-white ASCII grid cleanly
  const fontSize = Math.round(cellH * 0.96);
  ctx.font = `600 ${fontSize}px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const animTick = Math.floor(sim.time * 18);
  const smokeTick = Math.floor(sim.time * 10);
  const padRow = Math.min(rows - 1, Math.floor((height * 0.92) / cellH));

  for (let row = 0; row < rows; row++) {
    const py = (row + 0.5) * cellH;
    const rowOffset = row * cols;

    for (let col = 0; col < cols; col++) {
      const idx = rowOffset + col;
      const fire = fireField[idx];
      const spark = sparkField[idx];
      const smoke = smokeField[idx];

      if (fire <= 0.08 && spark <= 0.08 && smoke <= 0.07) {
        // Subtle monochrome ASCII pad shimmer directly under the thruster blast
        if (sim.padGlow > 0.12 && row === padRow) {
          const px = (col + 0.5) * cellW;
          const distNorm = Math.abs(px - centerX) / (width * 0.36);
          if (distNorm < 1) {
            const padIntensity = (1 - distNorm) * sim.padGlow;
            if (padIntensity > 0.12) {
              const glyph = padIntensity > 0.42 ? "=" : padIntensity > 0.24 ? "-" : ".";
              ctx.fillStyle = `rgba(212, 212, 212, ${(padIntensity * 0.55).toFixed(2)})`;
              ctx.fillText(glyph, px, py);
            }
          }
        }
        continue;
      }

      const px = (col + 0.5) * cellW;

      // Priority 1: Live burning ASCII rocket fire (stark high-contrast white & bright silver)
      if (fire > 0.1) {
        const h = cellHash(col, row, animTick);
        let glyph: string;
        let lum: number;
        let alpha: number;

        if (fire > 0.62) {
          glyph = FIRE_CORE_GLYPHS[Math.floor(h * FIRE_CORE_GLYPHS.length)];
          lum = 255;
          alpha = Math.min(1, 0.85 + fire * 0.2);
        } else if (fire > 0.32) {
          glyph = FIRE_MID_GLYPHS[Math.floor(h * FIRE_MID_GLYPHS.length)];
          lum = 232;
          alpha = Math.min(0.96, 0.55 + fire * 0.6);
        } else {
          glyph = FIRE_EDGE_GLYPHS[Math.floor(h * FIRE_EDGE_GLYPHS.length)];
          lum = 186;
          alpha = Math.min(0.82, fire * 2.1);
        }

        ctx.fillStyle = `rgba(${lum}, ${lum}, ${lum}, ${alpha.toFixed(2)})`;
        ctx.fillText(glyph, px, py);
        continue;
      }

      // Priority 2: Crisp white ASCII sparks/embers
      if (spark > 0.14 && spark > smoke * 0.65) {
        const glyph = spark > 0.65 ? "*" : spark > 0.35 ? "+" : ".";
        const lum = spark > 0.55 ? 255 : 210;
        ctx.fillStyle = `rgba(${lum}, ${lum}, ${lum}, ${Math.min(1, spark).toFixed(2)})`;
        ctx.fillText(glyph, px, py);
        continue;
      }

      // Priority 3: Layered monochrome black-and-white billowing ASCII smoke
      const organicNoise = (cellHash(col, row, smokeTick) - 0.5) * 0.14;
      const density = Math.max(0, Math.min(1, smoke * 0.92 + organicNoise));
      if (density <= 0.06) continue;

      const rampIdx = Math.min(
        SMOKE_RAMP.length - 1,
        Math.max(1, Math.floor(density * (SMOKE_RAMP.length - 1))),
      );
      const glyph = SMOKE_RAMP[rampIdx];
      const shade = Math.min(1, shadeField[idx]);
      // Crisp grayscale range from dark slate (110) through bright ash-white (244).
      const lum = Math.round(108 + density * 78 + shade * 58);
      const clampedLum = Math.min(246, Math.max(96, lum));
      const alpha = Math.min(0.95, 0.24 + density * 0.78);

      ctx.fillStyle = `rgba(${clampedLum}, ${clampedLum}, ${clampedLum}, ${alpha.toFixed(2)})`;
      ctx.fillText(glyph, px, py);
    }
  }
}
