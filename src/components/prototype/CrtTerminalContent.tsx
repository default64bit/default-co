"use client";

import { motion, AnimatePresence } from "motion/react";
import { MENU_ITEMS, type ConsolePrototypeState } from "./useConsolePrototypeState";

interface CrtTerminalContentProps {
  state: ConsolePrototypeState;
  compact?: boolean;
}

const FONT_SCALE = ["text-[11px]", "text-[13px]", "text-[15px]"] as const;

/**
 * PROTOTYPE: Shared semantic DOM terminal view inside the CRT Screen.
 * Includes the Figma menu, append-only history preview, CRT collapse power-off,
 * and the Rocket + loading bar + smoke lift-off + /Default Boot Sequence.
 */
export function CrtTerminalContent({ state, compact = false }: CrtTerminalContentProps) {
  const fontClass = FONT_SCALE[state.textSize];

  return (
    <div
      className={`relative h-full w-full overflow-hidden rounded-[inherit] bg-[#080909] font-mono text-zinc-200 select-text ${
        compact ? "p-3.5" : "p-5"
      } ${fontClass}`}
    >
      {/* Powering-off classic horizontal CRT collapse beam */}
      <AnimatePresence>
        {state.power === "powering-off" && (
          <motion.div
            key="crt-collapse"
            initial={{ scaleY: 1, scaleX: 1, opacity: 1 }}
            animate={{ scaleY: [1, 0.015, 0.015], scaleX: [1, 1, 0.02], opacity: [1, 1, 0] }}
            transition={{ duration: 0.4, times: [0, 0.55, 1], ease: "easeInOut" }}
            className="absolute inset-0 z-20 flex items-center justify-center bg-zinc-100/90"
          />
        )}
      </AnimatePresence>

      {/* Powered OFF black glass */}
      {state.power === "off" && (
        <div className="flex h-full w-full items-center justify-center text-[11px] tracking-widest text-zinc-700/60">
          [ NO SIGNAL — FLIP SAFETY COVER &amp; POWER ON ]
        </div>
      )}

      {/* Boot Sequence: Rocket + loading bar -> smoke lift-off -> /Default -> fade in */}
      {state.power === "booting" && (
        <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden">
          <AnimatePresence mode="wait">
            {(state.bootPhase === "loading" || state.bootPhase === "liftoff") && (
              <motion.div
                key="rocket-stage"
                initial={{ opacity: 0, y: 12 }}
                animate={
                  state.bootPhase === "liftoff"
                    ? { opacity: [1, 1, 0], y: [0, -14, -220], scale: [1, 1.08, 0.9] }
                    : { opacity: 1, y: 0 }
                }
                transition={{ duration: state.bootPhase === "liftoff" ? 0.72 : 0.25, ease: "easeIn" }}
                className="z-10 flex flex-col items-center gap-3"
              >
                <div className="text-4xl drop-shadow-[0_0_14px_rgba(110,231,183,0.45)]">🚀</div>
                <div className="w-44 rounded-xs border border-zinc-700 bg-zinc-950 p-0.5">
                  <div
                    className="h-2 bg-emerald-400 transition-all duration-75"
                    style={{ width: `${state.bootProgress}%` }}
                  />
                </div>
                <div className="text-[11px] tracking-wider text-zinc-400">
                  {state.bootPhase === "liftoff" ? "IGNITION..." : `BOOTING ${state.bootProgress}%`}
                </div>
              </motion.div>
            )}

            {state.bootPhase === "logo" && (
              <motion.div
                key="default-logo"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: [0, 1, 1, 0], scale: [0.92, 1.03, 1, 0.98] }}
                transition={{ duration: 1.05 }}
                className="z-20 flex flex-col items-center gap-1"
              >
                <div className="font-mono text-2xl font-bold tracking-[0.18em] text-white drop-shadow-[0_0_18px_rgba(147,197,253,0.65)]">
                  /Default
                </div>
                <div className="text-[10px] tracking-[0.25em] text-emerald-300/80">
                  SYSTEM ONLINE
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Smoke bloom covering CRT on lift-off */}
          <AnimatePresence>
            {(state.bootPhase === "liftoff" || state.bootPhase === "logo") && (
              <motion.div
                key="smoke-wipe"
                initial={{ opacity: 0, scale: 0.35, y: 80 }}
                animate={{
                  opacity: state.bootPhase === "liftoff" ? [0, 0.85, 0.95] : [0.9, 0.35, 0],
                  scale: state.bootPhase === "liftoff" ? [0.4, 1.6, 2.5] : 2.8,
                  y: state.bootPhase === "liftoff" ? [70, 0, -20] : -40,
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.85, ease: "easeOut" }}
                className="pointer-events-none absolute inset-0 z-10 rounded-full bg-[radial-gradient(circle,rgba(212,212,216,0.92)_0%,rgba(161,161,170,0.65)_42%,rgba(24,24,27,0.1)_78%)] blur-2xl"
              />
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Normal ON Terminal */}
      {state.power === "on" && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25 }}
          className="flex h-full flex-col justify-between gap-2 overflow-y-auto pr-1"
        >
          <div className="space-y-2.5">
            <div className="flex items-center gap-1 text-zinc-100">
              <span className="text-zinc-200">root@default.co</span>
              <span className="text-zinc-500">:</span>
              <span className="text-emerald-400">~</span>
              <span className="text-zinc-400">$</span>
              <span className="ml-1 inline-block h-[1.05em] w-[0.55em] animate-pulse bg-zinc-200 align-middle" />
            </div>

            <ul className="space-y-1 pl-1">
              {MENU_ITEMS.map((item, idx) => {
                const selected = idx === state.selectedIndex;
                return (
                  <li key={item}>
                    <button
                      type="button"
                      onClick={() => {
                        state.pressKeypad("Enter", 0.35, 0.1);
                      }}
                      className={`flex w-full items-center gap-1.5 text-left transition-colors ${
                        selected
                          ? "font-semibold text-sky-300 drop-shadow-[0_0_8px_rgba(125,211,252,0.45)]"
                          : "text-zinc-300 hover:text-white"
                      }`}
                    >
                      <span className="inline-block w-3">{selected ? ">" : ""}</span>
                      <span>{item}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {state.history.length > 0 && (
              <div className="mt-3 space-y-1.5 border-t border-zinc-800/80 pt-2 text-[0.9em]">
                {state.history.map((entry, i) => (
                  <div key={`${entry.cmd}-${i}`} className="space-y-0.5">
                    <div className="text-zinc-500">
                      $ <span className="text-emerald-300">{entry.cmd}</span>
                    </div>
                    <div className="text-zinc-300">{entry.output}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="text-[10px] text-zinc-600">
            ↑/↓ menu · Enter run · Esc reset · Ctrl+L clear
          </div>
        </motion.div>
      )}
    </div>
  );
}
