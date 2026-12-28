"use client";

import { motion } from "motion/react";
import { PROFILE } from "@/content/site";
import type { BootPhase } from "@/lib/console/types";

export interface BootSequenceOverlayProps {
  bootPhase: BootPhase;
  bootProgress: number;
  reducedMotion: boolean;
  onSkip: () => void;
}

const SMOKE_PUFFS = [
  { id: "s1", x: "-38%", delay: 0.0, size: 78 },
  { id: "s2", x: "-18%", delay: 0.06, size: 96 },
  { id: "s3", x: "0%", delay: 0.03, size: 112 },
  { id: "s4", x: "20%", delay: 0.09, size: 92 },
  { id: "s5", x: "38%", delay: 0.05, size: 80 },
  { id: "s6", x: "-26%", delay: 0.14, size: 108 },
  { id: "s7", x: "24%", delay: 0.12, size: 104 },
];

export function BootSequenceOverlay({
  bootPhase,
  bootProgress,
  reducedMotion,
  onSkip,
}: BootSequenceOverlayProps) {
  const filledBlocks = Math.round((bootProgress / 100) * 16);
  const progressBar = `${"█".repeat(filledBlocks)}${"░".repeat(16 - filledBlocks)}`;

  return (
    <div
      role="status"
      aria-label={`Boot Sequence: ${bootPhase}`}
      onClick={onSkip}
      className="relative flex h-full w-full cursor-pointer flex-col items-center justify-center overflow-hidden bg-[#06090b] p-5 text-center select-none"
    >
      {/* Rocket + Loading bar phase */}
      {(bootPhase === "loading" || bootPhase === "liftoff") && (
        <motion.div
          animate={
            bootPhase === "liftoff" && !reducedMotion
              ? { y: -240, scale: 1.06, opacity: 0.2 }
              : { y: 0, scale: 1, opacity: 1 }
          }
          transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 flex flex-col items-center gap-3"
        >
          <svg
            width="64"
            height="84"
            viewBox="0 0 16 21"
            shapeRendering="crispEdges"
            aria-hidden="true"
            className="drop-shadow-[0_0_14px_rgba(125,249,190,0.45)]"
          >
            <rect x="7" y="1" width="2" height="2" fill="#e4e4e7" />
            <rect x="6" y="3" width="4" height="2" fill="#f4f4f5" />
            <rect x="5" y="5" width="6" height="8" fill="#d4d4d8" />
            <rect x="7" y="7" width="2" height="2" fill="#34d399" />
            <rect x="3" y="10" width="2" height="4" fill="#ef4444" />
            <rect x="11" y="10" width="2" height="4" fill="#ef4444" />
            <rect x="6" y="13" width="4" height="2" fill="#52525b" />
            <rect
              x="6"
              y="15"
              width="4"
              height={bootPhase === "liftoff" ? "4" : "2"}
              fill="#f59e0b"
            />
            <rect
              x="7"
              y="17"
              width="2"
              height={bootPhase === "liftoff" ? "4" : "2"}
              fill="#fef08a"
            />
          </svg>

          <div className="space-y-1 font-mono">
            <p className="text-[11px] tracking-[0.22em] text-[var(--crt-accent)]">
              {bootPhase === "liftoff"
                ? "LIFTOFF · LAUNCHING CONSOLE"
                : "IGNITING DEFAULT.CO KERNEL"}
            </p>
            <p className="text-xs tracking-wider text-[var(--crt-heading)]">
              [{progressBar}] {bootProgress}%
            </p>
          </div>
        </motion.div>
      )}

      {/* Rising pixel smoke veil covering the CRT Screen during lift-off */}
      {bootPhase === "liftoff" && !reducedMotion ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-end justify-center overflow-hidden"
        >
          {SMOKE_PUFFS.map((puff) => (
            <motion.div
              key={puff.id}
              initial={{ y: 80, opacity: 0, scale: 0.6 }}
              animate={{ y: -140, opacity: [0, 0.92, 0.85], scale: 2.6 }}
              transition={{ duration: 0.64, delay: puff.delay, ease: "easeOut" }}
              style={{
                left: `calc(50% + ${puff.x})`,
                width: puff.size,
                height: puff.size,
              }}
              className="absolute bottom-[-24px] -translate-x-1/2 rounded-sm bg-zinc-200/85 shadow-[0_0_24px_rgba(228,228,231,0.5)]"
            />
          ))}
        </div>
      ) : null}

      {/* /Default Logo Reveal & Fade-Out phase */}
      {(bootPhase === "logo" || bootPhase === "done") && (
        <motion.div
          initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.94 }}
          animate={
            bootPhase === "done"
              ? { opacity: 0, scale: 1 }
              : { opacity: 1, scale: 1 }
          }
          transition={{ duration: reducedMotion ? 0.08 : 0.3 }}
          className="relative z-30 space-y-2"
        >
          <p className="font-mono text-3xl font-bold tracking-tight text-[var(--crt-heading)] drop-shadow-[0_0_20px_rgba(125,249,190,0.45)] sm:text-4xl">
            {PROFILE.brand}
          </p>
          <p className="font-mono text-[11px] tracking-[0.24em] text-[var(--crt-accent)] uppercase">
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
        className="absolute right-3 bottom-2.5 z-40 border border-zinc-700/70 bg-black/60 px-2 py-0.5 font-mono text-[10px] tracking-wider text-zinc-400 hover:border-zinc-500 hover:text-zinc-200"
      >
        Skip [Esc]
      </button>
    </div>
  );
}
