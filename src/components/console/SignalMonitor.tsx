import { useEffect, useRef, type ReactNode } from "react";
import type { SignalMode } from "@/lib/console/types";
import type { ConsoleHardwareState } from "./ConsoleShell";
import { bounds } from "./hardwareLayout";
import { columns, rows, signalFrame } from "./signalFrames";

const pitch = 8;
const stillTime: Record<SignalMode, number> = {
  idle: 0,
  typing: 0.2,
  navigating: 0.5,
  booting: 1.3,
  printing: 0.6,
  printed: 0.4,
  error: 0.4,
  off: 0,
};

export function SignalMonitor({
  state,
  children,
}: {
  state: ConsoleHardwareState;
  children: ReactNode;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { signalMode: mode, signalPulse, reducedMotion } = state;
  const previous = useRef(new Uint8Array(columns * rows));
  const strikes = useRef({ pulse: -1, count: 0 });

  useEffect(() => {
    if (!window.CanvasRenderingContext2D) return;
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const phosphor = previous.current;
    const keys = strikes.current;
    if (mode !== "typing") keys.count = 0;
    else if (keys.pulse !== signalPulse) keys.count++;
    keys.pulse = signalPulse;
    const start = performance.now();
    let last = start;
    let frame = 0;

    const paint = (now: number) => {
      const t = reducedMotion ? stillTime[mode] : (now - start) / 1000;
      const pixels = signalFrame(mode, t, keys.count);
      const decay = reducedMotion || mode === "off" ? 0 : Math.exp(-(now - last) / 37);
      last = now;
      ctx.clearRect(0, 0, columns * pitch, rows * pitch);
      for (let i = 0; i < pixels.length; i++) {
        const level = Math.max(pixels[i], Math.floor(phosphor[i] * decay));
        phosphor[i] = level;
        if (level < 6) continue;
        const x = (i % columns) * pitch;
        const y = Math.floor(i / columns) * pitch;
        ctx.globalAlpha = level / 255;
        ctx.fillStyle = "#ff074e";
        ctx.fillRect(x, y, 7, 7);
        ctx.fillStyle = "#ffacc8";
        ctx.fillRect(x + 1, y + 1, 5, 4);
      }
      ctx.globalAlpha = 1;
    };
    const animate = (now: number) => {
      if (now - last >= 1000 / 30 - 1) paint(now);
      frame = requestAnimationFrame(animate);
    };
    paint(start);
    if (!reducedMotion && mode !== "off") frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [mode, reducedMotion, signalPulse]);

  return (
    <div
      className="signal"
      aria-label={`Signal Monitor (${mode})`}
      style={bounds(state.layout.signal)}
    >
      <div>
        <canvas ref={ref} width={columns * pitch} height={rows * pitch} />
        {children}
      </div>
    </div>
  );
}
