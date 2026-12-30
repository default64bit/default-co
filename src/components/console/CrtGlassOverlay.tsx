"use client";

import { Fragment, useEffect, useId, useRef, useState } from "react";
import type { CrtTheme, PowerState } from "@/lib/console/types";
import { useHasWebGL2 } from "@/lib/webgl";
import { alertBeaconPhase } from "./alertBeacon";
import { createGlass, type GlassLens } from "./glassSurface";
import {
  IDLE_VHS_SAMPLE,
  createVhsBurst,
  nextVhsDelayMs,
  resolveVhsConfig,
  sampleVhsBurst,
  type VhsBurst,
  type VhsSample,
  type VhsScheduleConfig,
} from "./vhsEffect";

export interface CrtGlassOverlayProps {
  variant?: "terminal" | "signal";
  power: PowerState;
  alertActive: boolean;
  theme: CrtTheme;
  reducedMotion: boolean;
  bulbOrigin?: readonly [number, number];
  /** Optional timing/intensity overrides for the intermittent CRT VHS tape effect. */
  vhsConfig?: Partial<VhsScheduleConfig>;
  /** Optional RNG override for deterministic VHS burst tests. */
  vhsRandom?: () => number;
}

function applyVhsDom(surface: HTMLElement | null, sample: VhsSample) {
  if (!surface) return;
  const screenFrame = surface.closest<HTMLElement>(".crt-screen-frame");
  const targets = screenFrame ? [surface, screenFrame] : [surface];
  for (const el of targets) {
    if (sample.active) {
      el.dataset.vhs = "active";
      el.style.setProperty("--vhs-intensity", sample.intensity.toFixed(3));
      el.style.setProperty("--vhs-shift-x", `${sample.shiftX.toFixed(2)}px`);
      el.style.setProperty("--vhs-skew-x", `${sample.skewX.toFixed(3)}deg`);
      el.style.setProperty("--vhs-chroma", `${sample.chromaPx.toFixed(2)}px`);
      const creasePct = (((sample.tapeTime * 34) % 120) - 10).toFixed(2);
      el.style.setProperty("--vhs-crease-y", `${creasePct}%`);
    } else {
      el.dataset.vhs = "idle";
      el.style.removeProperty("--vhs-intensity");
      el.style.removeProperty("--vhs-shift-x");
      el.style.removeProperty("--vhs-skew-x");
      el.style.removeProperty("--vhs-chroma");
      el.style.removeProperty("--vhs-crease-y");
    }
  }
}

const THEME_TINT: Record<CrtTheme, [number, number, number]> = {
  default: [0.64, 0.92, 0.82],
  green: [0.35, 0.96, 0.48],
  amber: [0.98, 0.72, 0.24],
};

// Argoman V5 BackdropGlass uses a 5% shift on either side of green.
const channels = [
  { name: "red", shift: 1.05, matrix: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" },
  { name: "green", shift: 1, matrix: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" },
  { name: "blue", shift: 0.95, matrix: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" },
];

export function CrtGlassOverlay(props: CrtGlassOverlayProps) {
  const signal = props.variant === "signal";
  const surfaceRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const filterId = useId();
  const hasWebGL2 = useHasWebGL2();
  const useShader = hasWebGL2 && !props.reducedMotion;
  const [surface, setSurface] = useState<{ lens: GlassLens | null } | null>(null);
  const stateRef = useRef(props);
  const vhsBurstRef = useRef<VhsBurst | null>(null);
  const rendererRunningRef = useRef(false);
  const vhsRedrawRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    stateRef.current = props;
  }, [props]);

  const {
    initialDelayMinMs,
    initialDelayMaxMs,
    cooldownMinMs,
    cooldownMaxMs,
    burstMinMs,
    burstMaxMs,
    intensityMin,
    intensityMax,
  } = resolveVhsConfig(props.vhsConfig);

  // Schedule occasional randomized VHS tape bursts on the primary CRT Screen only,
  // with generous calm delays in between so reading is never disrupted.
  useEffect(() => {
    const surfaceEl = surfaceRef.current;
    vhsBurstRef.current = null;
    applyVhsDom(surfaceEl, IDLE_VHS_SAMPLE);
    vhsRedrawRef.current?.();

    if (signal || props.power !== "on" || props.reducedMotion) {
      return;
    }

    const config: VhsScheduleConfig = {
      initialDelayMinMs,
      initialDelayMaxMs,
      cooldownMinMs,
      cooldownMaxMs,
      burstMinMs,
      burstMaxMs,
      intensityMin,
      intensityMax,
    };

    let disposed = false;
    let startTimer = 0;
    let endTimer = 0;
    let fallbackRaf = 0;

    const getRandom = () => stateRef.current.vhsRandom ?? Math.random;

    const stopFallbackLoop = () => {
      if (fallbackRaf) {
        cancelAnimationFrame(fallbackRaf);
        fallbackRaf = 0;
      }
    };

    const runFallbackFrame = (now: number) => {
      if (disposed || rendererRunningRef.current) {
        fallbackRaf = 0;
        return;
      }
      const sample = sampleVhsBurst(vhsBurstRef.current, now);
      applyVhsDom(surfaceRef.current, sample);
      if (sample.active) {
        fallbackRaf = requestAnimationFrame(runFallbackFrame);
      } else {
        fallbackRaf = 0;
      }
    };

    const clearAll = () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(endTimer);
      startTimer = 0;
      endTimer = 0;
      stopFallbackLoop();
      vhsBurstRef.current = null;
      applyVhsDom(surfaceRef.current, IDLE_VHS_SAMPLE);
      vhsRedrawRef.current?.();
    };

    const scheduleNext = (isInitial: boolean) => {
      if (disposed || document.visibilityState === "hidden") return;
      const delay = nextVhsDelayMs(isInitial, getRandom(), config);
      startTimer = window.setTimeout(beginBurst, delay);
    };

    const finishBurst = () => {
      endTimer = 0;
      stopFallbackLoop();
      vhsBurstRef.current = null;
      applyVhsDom(surfaceRef.current, IDLE_VHS_SAMPLE);
      vhsRedrawRef.current?.();
      scheduleNext(false);
    };

    const beginBurst = () => {
      startTimer = 0;
      if (disposed || document.visibilityState === "hidden") return;
      const now = performance.now();
      const burst = createVhsBurst(now, getRandom(), config);
      vhsBurstRef.current = burst;
      const initialSample = sampleVhsBurst(burst, now);
      applyVhsDom(surfaceRef.current, initialSample);
      if (rendererRunningRef.current) {
        vhsRedrawRef.current?.();
      } else {
        stopFallbackLoop();
        fallbackRaf = requestAnimationFrame(runFallbackFrame);
      }
      endTimer = window.setTimeout(finishBurst, burst.durationMs);
    };

    const onVisibilityChange = () => {
      clearAll();
      if (document.visibilityState !== "hidden") {
        scheduleNext(false);
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    scheduleNext(true);

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      clearAll();
    };
  }, [
    signal,
    props.power,
    props.reducedMotion,
    initialDelayMinMs,
    initialDelayMaxMs,
    cooldownMinMs,
    cooldownMaxMs,
    burstMinMs,
    burstMaxMs,
    intensityMin,
    intensityMax,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!useShader || !canvas) return;

    // Only apply SVG displacement refraction on the small Signal Monitor LED tube.
    // The primary terminal CRT holds crisp UI text right into the bottom/corners,
    // where heavy corner bending distorts typography and looks like a display bug.
    const live =
      signal &&
      /\b(?:(?:Headless)?Chrome|Chromium)\//.test(navigator.userAgent) &&
      window.CSS?.supports("backdrop-filter", `url(#${filterId})`);
    let renderer: ReturnType<typeof createGlass>;
    let frame = 0;
    let last = -Infinity;
    let lastSize = "";
    const start = performance.now();

    let alertLevel = stateRef.current.alertActive ? 1 : 0;
    const draw = (now: number) => {
      const { power, alertActive, theme, bulbOrigin } = stateRef.current;
      const dtMs = Math.min(Math.max(now - last, 0), 80);
      const targetAlert = alertActive ? 1 : 0;
      const alertEase = 1 - Math.exp(-dtMs / (alertActive ? 95 : 75));
      alertLevel += (targetAlert - alertLevel) * alertEase;
      if (Math.abs(targetAlert - alertLevel) < 0.002) alertLevel = targetAlert;
      const vhs =
        !signal && power === "on"
          ? sampleVhsBurst(vhsBurstRef.current, now)
          : IDLE_VHS_SAMPLE;
      if (!signal) {
        applyVhsDom(surfaceRef.current, vhs);
      }
      renderer?.draw(
        (now - start) / 1000,
        power !== "off",
        alertLevel,
        alertBeaconPhase(now),
        THEME_TINT[theme],
        bulbOrigin?.[0],
        bulbOrigin?.[1],
        vhs.intensity,
        vhs.tapeTime,
        vhs.creaseNoise,
      );
      last = now;
    };
    const animate = (now: number) => {
      const { power, alertActive } = stateRef.current;
      const vhsActive = !signal && vhsBurstRef.current !== null;
      if (
        alertActive ||
        alertLevel > 0.002 ||
        vhsActive ||
        now - last >= (power === "off" ? 250 : 40)
      ) {
        draw(now);
      }
      frame = requestAnimationFrame(animate);
    };
    const resize = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height || !renderer) return;
      const radius = parseFloat(getComputedStyle(canvas).borderTopLeftRadius);
      const size = [width, height, radius, window.devicePixelRatio].join("/");
      if (lastSize === size) return;
      lastSize = size;
      const lens = renderer.resize(width, height, radius, live);
      draw(performance.now());
      setSurface({ lens });
    };
    const initialize = () => {
      renderer = createGlass(canvas, signal);
      if (!renderer) {
        rendererRunningRef.current = false;
        vhsRedrawRef.current = null;
        setSurface(null);
        return;
      }
      rendererRunningRef.current = true;
      vhsRedrawRef.current = () => draw(performance.now());
      lastSize = "";
      resize();
      frame = requestAnimationFrame(animate);
    };
    const lose = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      renderer = undefined;
      rendererRunningRef.current = false;
      vhsRedrawRef.current = null;
      setSurface(null);
    };
    initialize();
    if (!renderer) return;
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener("resize", resize);
    canvas.addEventListener("webglcontextlost", lose);
    canvas.addEventListener("webglcontextrestored", initialize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("webglcontextlost", lose);
      canvas.removeEventListener("webglcontextrestored", initialize);
      cancelAnimationFrame(frame);
      rendererRunningRef.current = false;
      vhsRedrawRef.current = null;
      renderer?.dispose();
    };
  }, [filterId, useShader, signal]);

  const active = useShader && surface !== null;
  const lens = active ? surface.lens : null;
  return (
    <div
      ref={surfaceRef}
      aria-hidden="true"
      className="crt-glass pointer-events-none absolute inset-0 z-20 rounded-[inherit] forced-colors:hidden"
      data-renderer={active ? "shader" : "css"}
      style={lens ? { backdropFilter: `url(#${filterId})` } : undefined}
    >
      {lens && (
        <svg className="absolute size-0">
          <filter
            id={filterId}
            x="0"
            y="0"
            width={lens.width}
            height={lens.height}
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feImage
              href={lens.url}
              x="0"
              y="0"
              width={lens.width}
              height={lens.height}
              preserveAspectRatio="none"
              result="lensMap"
            />
            {channels.map(({ name, shift, matrix }) => (
              <Fragment key={name}>
                <feDisplacementMap
                  in="SourceGraphic"
                  in2="lensMap"
                  scale={lens.scale * shift}
                  xChannelSelector="R"
                  yChannelSelector="G"
                />
                <feColorMatrix values={matrix} result={name} />
              </Fragment>
            ))}
            <feBlend in="red" in2="green" mode="screen" result="redGreen" />
            <feBlend in="redGreen" in2="blue" mode="screen" />
          </filter>
        </svg>
      )}
      {useShader && (
        <canvas ref={canvasRef} className="absolute inset-0 size-full rounded-[inherit]" />
      )}
    </div>
  );
}
