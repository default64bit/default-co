"use client";

import { Fragment, useEffect, useId, useRef, useState } from "react";
import type { CrtTheme, PowerState } from "@/lib/console/types";
import { useHasWebGL2 } from "@/lib/webgl";
import { createGlass, type GlassLens } from "./glassSurface";

export interface CrtGlassOverlayProps {
  variant?: "terminal" | "signal";
  power: PowerState;
  alertActive: boolean;
  theme: CrtTheme;
  reducedMotion: boolean;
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
  useEffect(() => {
    stateRef.current = props;
  }, [props]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!useShader || !canvas) return;

    // Safari and Firefox can parse the URL syntax without rendering live
    // displacement. Keep the lit glass there without filtering the text.
    const live =
      /\b(?:(?:Headless)?Chrome|Chromium)\//.test(navigator.userAgent) &&
      window.CSS?.supports("backdrop-filter", `url(#${filterId})`);
    let renderer: ReturnType<typeof createGlass>;
    let frame = 0;
    let last = -Infinity;
    let lastSize = "";
    const start = performance.now();

    // Shift the reflection over the small tube, leaving the matrix itself fixed.
    // The glass ignores hits so the display can still receive touch/scroll events.
    const monitor = signal ? surfaceRef.current?.parentElement : null;
    let targetX = 0,
      targetY = 0,
      offsetX = 0,
      offsetY = 0;
    const move = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 0.09;
      targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 0.13;
    };
    const release = () => {
      targetX = targetY = 0;
    };
    const draw = (now: number) => {
      const { power, alertActive, theme } = stateRef.current;
      const ease = 1 - Math.exp(-(now - last) / 100);
      offsetX += (targetX - offsetX) * ease;
      offsetY += (targetY - offsetY) * ease;
      renderer?.draw(
        (now - start) / 1000,
        power !== "off",
        alertActive,
        THEME_TINT[theme],
        offsetX,
        offsetY,
      );
      last = now;
    };
    const animate = (now: number) => {
      const { power, alertActive } = stateRef.current;
      if (alertActive || now - last >= (power === "off" ? 250 : 40)) draw(now);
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
        setSurface(null);
        return;
      }
      lastSize = "";
      resize();
      frame = requestAnimationFrame(animate);
    };
    const lose = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      renderer = undefined;
      setSurface(null);
    };
    initialize();
    if (!renderer) return;
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    monitor?.addEventListener("pointermove", move);
    monitor?.addEventListener("pointerdown", move);
    monitor?.addEventListener("pointerleave", release);
    monitor?.addEventListener("pointercancel", release);
    window.addEventListener("resize", resize);
    canvas.addEventListener("webglcontextlost", lose);
    canvas.addEventListener("webglcontextrestored", initialize);
    return () => {
      observer.disconnect();
      monitor?.removeEventListener("pointermove", move);
      monitor?.removeEventListener("pointerdown", move);
      monitor?.removeEventListener("pointerleave", release);
      monitor?.removeEventListener("pointercancel", release);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("webglcontextlost", lose);
      canvas.removeEventListener("webglcontextrestored", initialize);
      cancelAnimationFrame(frame);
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
