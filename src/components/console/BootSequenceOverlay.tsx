"use client";

import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { PROFILE } from "@/content/site";
import type { BootPhase } from "@/lib/console/types";
import { createSmokeSim, renderSmokeSim, stepSmokeSim } from "./rocketSmoke";

export interface BootSequenceOverlayProps {
  bootPhase: BootPhase;
  bootProgress: number;
  reducedMotion: boolean;
  onSkip: () => void;
}

const PROGRESS_SEGMENTS = 12;

export function BootSequenceOverlay({
  bootPhase,
  bootProgress,
  reducedMotion,
  onSkip,
}: BootSequenceOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rocketRef = useRef<HTMLElement | null>(null);
  const stateRef = useRef({ bootPhase, bootProgress });
  useEffect(() => {
    stateRef.current = { bootPhase, bootProgress };
  }, [bootPhase, bootProgress]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reducedMotion || !window.CanvasRenderingContext2D) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const sim = createSmokeSim();
    let frame = 0;
    let lastTime = performance.now();
    let width = 0;
    let height = 0;

    const syncSize = () => {
      const nextWidth = canvas.clientWidth || 640;
      const nextHeight = canvas.clientHeight || 380;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextWidth === width && nextHeight === height) return;
      width = nextWidth;
      height = nextHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncSize();
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncSize) : null;
    observer?.observe(canvas);

    const tick = (now: number) => {
      const dtSec = (now - lastTime) / 1000;
      lastTime = now;
      const { bootPhase: currentPhase, bootProgress: currentProgress } = stateRef.current;
      const cssMono = getComputedStyle(canvas).getPropertyValue("--font-geist-mono").trim();
      const monoFont = cssMono
        ? `${cssMono}, ui-monospace, monospace`
        : "ui-monospace, monospace";

      // Track the rocket's exact rendered nozzle position on every frame so the
      // ASCII fire jet and smoke stay locked to the thruster across any screen size.
      let nozzle: { x: number; y: number } | null = null;
      const rocketEl = rocketRef.current;
      if (rocketEl) {
        const canvasRect = canvas.getBoundingClientRect();
        const rocketRect = rocketEl.getBoundingClientRect();
        if (canvasRect.width > 0 && rocketRect.height > 0) {
          nozzle = {
            x: rocketRect.left - canvasRect.left + rocketRect.width * 0.5,
            y: rocketRect.bottom - canvasRect.top - rocketRect.height * 0.04,
          };
        }
      }

      stepSmokeSim(sim, dtSec, width, height, currentPhase, currentProgress, nozzle);
      renderSmokeSim(ctx, sim, width, height, currentPhase, currentProgress, monoFont, nozzle);

      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [reducedMotion]);

  const activeSegments = Math.round((bootProgress / 100) * PROGRESS_SEGMENTS);
  const shakeAmplitude =
    bootPhase === "liftoff" ? 1.8 : 0.35 + (bootProgress / 100) * 1.15;

  return (
    <div
      role="status"
      aria-label={`Boot Sequence: ${bootPhase}`}
      onClick={onSkip}
      className="relative flex h-full w-full cursor-pointer flex-col items-center justify-center overflow-hidden bg-[var(--crt-bg)] p-5 text-center select-none"
    >
      {/* Procedural volumetric exhaust plume, ground-deflected billows & clearing smoke */}
      {!reducedMotion ? (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          data-testid="boot-smoke-canvas"
          className="pointer-events-none absolute inset-0 z-20 size-full"
        />
      ) : null}

      {/* Rocket ascending cleanly off the pad while telemetry fades below */}
      {(bootPhase === "loading" || bootPhase === "liftoff") && (
        <div className="relative z-10 flex flex-col items-center gap-4">
          <motion.div
            animate={
              bootPhase === "liftoff" && !reducedMotion
                ? { y: "-460%", scale: 1.05 }
                : { y: 0, scale: 1 }
            }
            transition={{ duration: 0.58, ease: [0.54, 0, 0.76, 0.4] }}
          >
            <motion.i
              ref={rocketRef}
              aria-hidden="true"
              className="launch-rocket"
              animate={
                reducedMotion
                  ? {}
                  : {
                      x: [0, shakeAmplitude, -shakeAmplitude, 0],
                      y: [0, -0.6, 0.6, 0],
                    }
              }
              transition={{ repeat: Infinity, duration: 0.095 }}
            />
          </motion.div>

          <motion.div
            animate={
              bootPhase === "liftoff" && !reducedMotion
                ? { opacity: 0, y: 12 }
                : { opacity: 1, y: 0 }
            }
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="space-y-1.5 font-mono"
          >
            <p className="text-[0.82em] tracking-[0.22em] text-[var(--crt-accent)] uppercase">
              {bootPhase === "liftoff"
                ? "LIFTOFF · LAUNCHING CONSOLE"
                : "IGNITING DEFAULT.CO KERNEL"}
            </p>
            <div className="flex items-center justify-center gap-2">
              <span aria-hidden="true" className="inline-flex items-center gap-[3px]">
                {Array.from({ length: PROGRESS_SEGMENTS }, (_, idx) => (
                  <span
                    key={idx}
                    className={`block h-2 w-2 rounded-[1.5px] transition-colors ${
                      idx < activeSegments
                        ? "bg-[var(--crt-accent)] shadow-[0_0_7px_var(--crt-accent-glow)]"
                        : "bg-white/10"
                    }`}
                  />
                ))}
              </span>
              <span className="text-[0.84em] tracking-wider text-[var(--crt-heading)]">
                {bootProgress}%
              </span>
            </div>
          </motion.div>
        </div>
      )}

      {/* /Default Logo emerging cleanly through the dissipating smoke */}
      {(bootPhase === "logo" || bootPhase === "done") && (
        <motion.div
          initial={{
            opacity: 0,
            scale: reducedMotion ? 1 : 0.94,
            filter: reducedMotion ? "none" : "blur(4px)",
          }}
          animate={
            bootPhase === "done"
              ? { opacity: 0, scale: 1.02, filter: "none" }
              : { opacity: 1, scale: 1, filter: "blur(0px)" }
          }
          transition={{ duration: reducedMotion ? 0.08 : 0.36, ease: "easeOut" }}
          className="relative z-30 space-y-2"
        >
          <p className="launch-title text-[var(--crt-heading)] [text-shadow:0_0_24px_var(--crt-accent-glow)]">
            {PROFILE.brand}
          </p>
          <p className="font-mono text-[0.82em] tracking-[0.24em] text-[var(--crt-accent)] uppercase">
            {PROFILE.fullName.toUpperCase()} · READY
          </p>
        </motion.div>
      )}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSkip();
        }}
        className="crt-chip absolute right-4 bottom-3 z-40 cursor-pointer bg-black/70 px-2.5 py-1 text-[0.8em] tracking-wider text-[var(--crt-muted)] transition-colors hover:border-[var(--crt-accent-border)] hover:text-[var(--crt-heading)]"
      >
        Skip [Esc]
      </button>
    </div>
  );
}
