"use client";

import { useEffect, useRef } from "react";
import type { SignalMode } from "./useConsolePrototypeState";

interface SignalMonitorCanvasProps {
  mode: SignalMode;
  className?: string;
}

const COLS = 28;
const ROWS = 13;

/**
 * PROTOTYPE: Pixelated LED-matrix Signal Monitor canvas.
 * Matches Figma's red waveform at idle + reactive states from ref-signal-monitor-pixel-matrix-boot.mp4
 * and ref-chassis-keypad-rocker-and-signal-display.mp4.
 */
export function SignalMonitorCanvas({ mode, className = "" }: SignalMonitorCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const curMode = modeRef.current;
      const w = canvas.width;
      const h = canvas.height;

      ctx.fillStyle = "#08090b";
      ctx.fillRect(0, 0, w, h);

      const cellW = w / COLS;
      const cellH = h / ROWS;
      const padX = cellW * 0.22;
      const padY = cellH * 0.24;
      const midY = (ROWS - 1) / 2;

      for (let x = 0; x < COLS; x++) {
        for (let y = 0; y < ROWS; y++) {
          let intensity = 0;
          let color = "255, 42, 68"; // Figma red phosphor

          if (curMode === "off") {
            intensity = 0;
          } else if (curMode === "booting") {
            // Corner brackets + scanning wave
            const isCorner =
              (x < 4 || x >= COLS - 4) && (y < 3 || y >= ROWS - 3);
            const scanX = ((t * 28) % (COLS + 8)) - 4;
            const wave = Math.exp(-Math.pow((x - scanX) * 0.45, 2));
            intensity = isCorner ? 0.95 : wave * 0.7;
            color = "235, 244, 255";
          } else if (curMode === "printing") {
            const barLen = Math.floor(((t * 14) % (COLS - 6)) + 3);
            if (y >= 5 && y <= 7 && x >= 3 && x < 3 + barLen) {
              intensity = 0.92;
              color = "255, 166, 48";
            }
          } else if (curMode === "printed") {
            // Pixel checkmark
            const check =
              (x === 10 && y === 7) ||
              (x === 11 && y === 8) ||
              (x === 12 && y === 9) ||
              (x === 13 && y === 8) ||
              (x === 14 && y === 7) ||
              (x === 15 && y === 6) ||
              (x === 16 && y === 5) ||
              (x === 17 && y === 4);
            if (check) {
              intensity = 1;
              color = "98, 224, 152";
            }
          } else if (curMode === "navigating") {
            const band = Math.abs(x - ((t * 36) % COLS));
            if (band < 2.2) {
              intensity = 1 - band / 2.4;
              color = "110, 210, 255";
            }
          } else {
            // Idle or typing spike: symmetric Figma red audio waveform
            const nx = (x / (COLS - 1)) * 2 - 1;
            const envelope = Math.exp(-nx * nx * 3.1);
            const boost = curMode === "typing" ? 1.55 : 1.0;
            const freq = curMode === "typing" ? 8.5 : 3.4;
            const amp =
              envelope *
              boost *
              (0.45 +
                0.35 * Math.sin(x * 1.15 + t * freq) +
                0.22 * Math.cos(x * 2.1 - t * (freq * 1.3))) *
              5.4;
            const dist = Math.abs(y - midY);
            if (dist <= Math.max(0.45, amp)) {
              intensity = Math.max(0.28, 1 - dist / (amp + 1.2));
            }
          }

          // Subtle unlit LED matrix grid cell
          ctx.fillStyle = "rgba(255,255,255,0.035)";
          ctx.fillRect(x * cellW + padX, y * cellH + padY, cellW - padX * 2, cellH - padY * 2);

          if (intensity > 0.04) {
            ctx.fillStyle = `rgba(${color}, ${Math.min(1, intensity)})`;
            ctx.shadowColor = `rgba(${color}, ${Math.min(0.9, intensity * 0.85)})`;
            ctx.shadowBlur = 7;
            ctx.fillRect(x * cellW + padX, y * cellH + padY, cellW - padX * 2, cellH - padY * 2);
            ctx.shadowBlur = 0;
          }
        }
      }

      // Vertical ribbed glass micro-lines (matching ref-signal-monitor-pixel-matrix-boot.mp4)
      ctx.fillStyle = "rgba(255,255,255,0.03)";
      for (let gx = 0; gx < w; gx += 4) {
        ctx.fillRect(gx, 0, 1, h);
      }

      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={224}
      height={104}
      className={`block h-full w-full ${className}`}
      aria-label={`Signal Monitor (${mode})`}
    />
  );
}
