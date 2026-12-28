"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import { CrtGlassOverlay } from "./CrtGlassOverlay";
import { CrtTerminalContent } from "./CrtTerminalContent";
import { SignalMonitorCanvas } from "./SignalMonitorCanvas";
import type { ConsolePrototypeState, KeypadKey } from "./useConsolePrototypeState";

interface VariantProps {
  state: ConsolePrototypeState;
}

const NOISE_SVG_DATA_URI = `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E")`;

/**
 * PROTOTYPE VARIANT A: Tactile CSS 3D + SVG micro-grain + Motion spring physics + WebGL2 CRT overlay.
 * Zero Three.js runtime — maximum crispness, native DOM responsiveness, simulated PBR sheen & rotating beacon.
 */
export function VariantACss3d({ state }: VariantProps) {
  const rxRaw = useMotionValue(0);
  const ryRaw = useMotionValue(0);
  const tzRaw = useMotionValue(0);

  const rotateX = useSpring(rxRaw, { stiffness: 320, damping: 18, mass: 0.9 });
  const rotateY = useSpring(ryRaw, { stiffness: 320, damping: 18, mass: 0.9 });
  const translateZ = useSpring(tzRaw, { stiffness: 360, damping: 20, mass: 0.8 });

  const [pointerLight, setPointerLight] = useState({ x: 35, y: 20 });

  useEffect(() => {
    if (state.recoil.seq === 0) return;
    rxRaw.set(state.recoil.rx);
    ryRaw.set(state.recoil.ry);
    tzRaw.set(state.recoil.tz);
    const id = window.setTimeout(() => {
      rxRaw.set(0);
      ryRaw.set(0);
      tzRaw.set(0);
    }, 110);
    return () => window.clearTimeout(id);
  }, [state.recoil, rxRaw, ryRaw, tzRaw]);

  const isOn = state.power !== "off";

  const keyBtn = (
    key: KeypadKey,
    label: string,
    xNorm: number,
    yNorm: number,
    accent: "default" | "enter" = "default",
  ) => {
    const pressed = Boolean(state.activeKeys[key]);
    return (
      <motion.button
        key={key}
        type="button"
        onClick={() => state.pressKeypad(key, xNorm, yNorm)}
        animate={{
          y: pressed ? 3 : 0,
          scale: pressed ? 0.965 : 1,
        }}
        whileTap={{ y: 3, scale: 0.965 }}
        transition={{ type: "spring", stiffness: 650, damping: 28 }}
        className={`relative flex items-center justify-center rounded-lg border font-mono text-xs font-medium transition-shadow select-none ${
          accent === "enter"
            ? "h-full border-emerald-200/20 bg-gradient-to-b from-[#6e907f] via-[#537364] to-[#3f594d] text-zinc-100 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_4px_0_#24332c,0_6px_12px_rgba(0,0,0,0.65)]"
            : "h-12 border-white/12 bg-gradient-to-b from-[#34373b] via-[#26292d] to-[#1e2024] text-zinc-200 shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),0_4px_0_#111316,0_6px_10px_rgba(0,0,0,0.6)]"
        } ${pressed ? "brightness-125 shadow-[inset_0_2px_6px_rgba(0,0,0,0.6),0_1px_0_#111]" : ""}`}
      >
        {/* Subtle glass top-edge highlight */}
        <span className="pointer-events-none absolute inset-x-1.5 top-1 h-[1px] rounded-full bg-white/25" />
        <span className={isOn ? "opacity-95" : "opacity-35"}>{label}</span>
      </motion.button>
    );
  };

  return (
    <div
      className="relative flex w-full items-center justify-center py-4"
      style={{ perspective: "1300px" }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPointerLight({
          x: ((e.clientX - rect.left) / rect.width) * 100,
          y: ((e.clientY - rect.top) / rect.height) * 100,
        });
      }}
    >
      {/* Ambient fire-alarm red wall spill when Alert Beacon is active */}
      <AnimatePresence>
        {state.alertBeaconActive && (
          <motion.div
            key="ambient-beacon-spill"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.22, 0.55, 0.22], rotate: [0, 360] }}
            exit={{ opacity: 0 }}
            transition={{
              opacity: { duration: 0.75, repeat: Infinity, ease: "easeInOut" },
              rotate: { duration: 1.4, repeat: Infinity, ease: "linear" },
            }}
            className="pointer-events-none absolute -inset-12 rounded-full blur-3xl"
            style={{
              background:
                "conic-gradient(from 0deg at 76% 24%, rgba(255,30,45,0.48) 0deg, transparent 70deg, rgba(255,20,40,0.3) 180deg, transparent 250deg)",
            }}
          />
        )}
      </AnimatePresence>

      {/* 3D Hardware Console Chassis */}
      <motion.div
        style={{
          rotateX,
          rotateY,
          z: translateZ,
          transformStyle: "preserve-3d",
        }}
        className="relative w-full max-w-[780px]"
      >
        {/* Left-edge Text-Size Wheel (A+ / A-) */}
        <div className="absolute top-16 -left-6 z-10 flex flex-col items-center gap-1 rounded-l-lg border border-r-0 border-white/10 bg-[#1a1c1e] px-1 py-2 shadow-[-6px_6px_14px_rgba(0,0,0,0.65)]">
          <button
            type="button"
            onClick={() => state.cycleTextSize(1)}
            className="font-mono text-[9px] text-zinc-400 hover:text-white"
            title="Increase terminal text size"
          >
            A+
          </button>
          <div
            onClick={() => state.cycleTextSize(state.textSize === 2 ? -1 : 1)}
            role="button"
            tabIndex={0}
            aria-label="Text-Size Wheel"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") state.cycleTextSize(state.textSize === 2 ? -1 : 1);
            }}
            className="relative h-14 w-3.5 cursor-pointer overflow-hidden rounded-sm border border-zinc-600 bg-gradient-to-b from-zinc-300 via-zinc-100 to-zinc-400 shadow-inner"
          >
            {/* Knurled notches */}
            <div
              className="absolute inset-0 transition-transform duration-200"
              style={{
                transform: `translateY(${(1 - state.textSize) * 10}px)`,
                backgroundImage:
                  "repeating-linear-gradient(to bottom, rgba(0,0,0,0.35) 0px, rgba(0,0,0,0.35) 1px, transparent 1px, transparent 5px)",
              }}
            />
            <div
              className="absolute inset-x-0 h-1 bg-zinc-900/70 transition-all duration-200"
              style={{ top: `${[72, 46, 18][state.textSize]}%` }}
            />
          </div>
          <button
            type="button"
            onClick={() => state.cycleTextSize(-1)}
            className="font-mono text-[9px] text-zinc-400 hover:text-white"
            title="Decrease terminal text size"
          >
            A-
          </button>
        </div>

        {/* Main matte dark graphite chassis body */}
        <div
          className="relative overflow-visible rounded-[28px] border border-white/10 bg-gradient-to-b from-[#252729] via-[#1c1e20] to-[#141517] p-5 shadow-[0_30px_70px_rgba(0,0,0,0.85),0_10px_0_#0d0e10,inset_0_1px_1px_rgba(255,255,255,0.14)]"
          style={{ transformStyle: "preserve-3d" }}
        >
          {/* Micro-grain matte plastic texture overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[28px] opacity-35 mix-blend-overlay"
            style={{ backgroundImage: NOISE_SVG_DATA_URI, backgroundSize: "140px 140px" }}
          />

          {/* Pointer-reactive studio specular sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[28px] opacity-40 transition-opacity"
            style={{
              background: `radial-gradient(420px circle at ${pointerLight.x}% ${pointerLight.y}%, rgba(255,255,255,0.08), transparent 65%)`,
            }}
          />

          {/* Sweeping Red Fire-Alarm Light Wash across the Console surface when Safety Cover is open */}
          <AnimatePresence>
            {state.alertBeaconActive && (
              <motion.div
                key="chassis-beacon-wash"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.35, 0.85, 0.35] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65, repeat: Infinity, ease: "easeInOut" }}
                className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[28px] mix-blend-screen"
              >
                <motion.div
                  animate={{ rotate: [0, 360] }}
                  transition={{ duration: 1.25, repeat: Infinity, ease: "linear" }}
                  className="absolute -top-40 -right-40 h-[560px] w-[560px]"
                  style={{
                    background:
                      "conic-gradient(from 0deg, rgba(255,30,45,0.58) 0deg, rgba(255,30,45,0.0) 65deg, rgba(255,40,55,0.42) 180deg, rgba(255,30,45,0.0) 245deg)",
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Chassis Inner Grid: Left CRT Screen (58%) + Right Hardware Stack (42%) */}
          <div className="relative z-10 grid grid-cols-1 gap-5 md:grid-cols-[1.35fr_1fr]">
            {/* LEFT: Recessed CRT Screen */}
            <div className="relative flex min-h-[370px] flex-col rounded-[22px] border border-black/80 bg-[#0b0c0d] p-2.5 shadow-[inset_0_8px_24px_rgba(0,0,0,0.95),0_1px_0_rgba(255,255,255,0.08)]">
              <div className="relative flex-1 overflow-hidden rounded-[16px] border border-zinc-800/80">
                <CrtTerminalContent state={state} />
                <CrtGlassOverlay power={state.power} alertActive={state.alertBeaconActive} />
              </div>
            </div>

            {/* RIGHT: Signal Monitor + Power Switch/Safety Cover/Alert Beacon + Keypad + Socials + Printer */}
            <div className="flex flex-col justify-between gap-4">
              {/* Row 1: Signal Monitor + Power Switch & Alert Beacon */}
              <div className="grid grid-cols-[1.65fr_1fr] items-stretch gap-3">
                {/* Signal Monitor */}
                <div className="relative overflow-hidden rounded-xl border border-black/80 bg-[#07080a] p-1.5 shadow-[inset_0_4px_14px_rgba(0,0,0,0.95),0_1px_0_rgba(255,255,255,0.08)]">
                  <div className="h-[78px] w-full overflow-hidden rounded-lg">
                    <SignalMonitorCanvas mode={state.signalMode} />
                  </div>
                  {/* Diagonal glass glare */}
                  <div className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-br from-white/10 via-transparent to-transparent" />
                </div>

                {/* Power Switch + Click-to-flip Safety Cover + Cycling Red Alert Beacon */}
                <div className="relative flex flex-col items-center justify-between rounded-xl border border-black/70 bg-[#151719] px-2 py-2 shadow-[inset_0_3px_10px_rgba(0,0,0,0.85)]">
                  {/* Top row: Power LED + Alert Beacon dome */}
                  <div className="flex w-full items-center justify-between px-0.5">
                    <div className="flex items-center gap-1">
                      <span
                        className={`h-1.5 w-1.5 rounded-full transition-all ${
                          isOn
                            ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]"
                            : "bg-zinc-700"
                        }`}
                      />
                      <span className="font-mono text-[8px] tracking-widest text-zinc-400">
                        POWER
                      </span>
                    </div>

                    {/* Fire-alarm cycling red Alert Beacon bulb */}
                    <div
                      className="relative flex h-3.5 w-3.5 items-center justify-center rounded-full border border-red-900/70 bg-[#2a090d]"
                      title={state.alertBeaconActive ? "Alert Beacon ACTIVE" : "Alert Beacon idle"}
                    >
                      <motion.span
                        animate={
                          state.alertBeaconActive
                            ? {
                                scale: [0.9, 1.35, 0.9],
                                opacity: [0.55, 1, 0.55],
                              }
                            : { scale: 1, opacity: 0.2 }
                        }
                        transition={{ duration: 0.55, repeat: Infinity, ease: "easeInOut" }}
                        className="h-2 w-2 rounded-full bg-red-500 shadow-[0_0_12px_3px_rgba(255,32,48,0.95)]"
                      />
                    </div>
                  </div>

                  {/* Guarded 3D Rocker Switch housing */}
                  <div
                    className="relative mt-1 flex h-12 w-10 items-center justify-center"
                    style={{ perspective: "260px", transformStyle: "preserve-3d" }}
                  >
                    {/* Actual Red 3D Power Switch Rocker */}
                    <button
                      type="button"
                      onClick={state.togglePowerSwitch}
                      aria-label={`Power Switch (${isOn ? "ON" : "OFF"})`}
                      className="relative flex h-11 w-7 flex-col items-center justify-between rounded-md border border-black bg-[#0d0e10] p-0.5 shadow-inner"
                    >
                      <motion.div
                        animate={{
                          rotateX: isOn ? -18 : 18,
                        }}
                        transition={{ type: "spring", stiffness: 520, damping: 24 }}
                        className="flex h-full w-full flex-col items-center justify-between rounded-sm bg-gradient-to-b from-red-500 via-red-600 to-red-800 py-1 font-mono text-[7px] font-bold text-red-100 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_2px_6px_rgba(0,0,0,0.8)]"
                      >
                        <span className={isOn ? "opacity-50" : "opacity-100"}>OFF</span>
                        <span className={isOn ? "opacity-100" : "opacity-50"}>ON</span>
                      </motion.div>
                    </button>

                    {/* Hinged Transparent Glass Safety Cover */}
                    <motion.button
                      type="button"
                      onClick={state.toggleSafetyCover}
                      aria-label={state.safetyCoverOpen ? "Close Safety Cover" : "Open Safety Cover"}
                      animate={{
                        rotateX: state.safetyCoverOpen ? 122 : 0,
                        y: state.safetyCoverOpen ? -4 : 0,
                      }}
                      transition={{ type: "spring", stiffness: 300, damping: 22 }}
                      style={{
                        transformOrigin: "top center",
                        transformStyle: "preserve-3d",
                      }}
                      className={`absolute -inset-1 z-20 cursor-pointer rounded-lg border border-white/35 bg-gradient-to-br from-white/22 via-sky-100/8 to-white/5 shadow-[inset_0_1px_2px_rgba(255,255,255,0.45),0_4px_10px_rgba(0,0,0,0.45)] backdrop-blur-[1.5px] ${
                        state.safetyCoverOpen ? "border-red-400/60" : "hover:border-white/55"
                      }`}
                    >
                      <span className="pointer-events-none absolute top-0.5 inset-x-2 h-[2px] rounded-full bg-zinc-400/60" />
                    </motion.button>
                  </div>
                </div>
              </div>

              {/* Row 2: Navigation Keypad (7 keys: Esc, Up, Clear / Left, Down, Right + tall Enter) */}
              <div className="grid grid-cols-[1fr_1fr_1fr_0.95fr] gap-2 rounded-2xl border border-black/70 bg-[#141618] p-2.5 shadow-[inset_0_4px_14px_rgba(0,0,0,0.85)]">
                {keyBtn("Esc", "Esc", 0.25, -0.05)}
                {keyBtn("Up", "↑", 0.45, -0.05)}
                {keyBtn("Clear", "Clear", 0.65, -0.05)}
                <div className="row-span-2">{keyBtn("Enter", "Enter", 0.85, 0.1, "enter")}</div>
                {keyBtn("Left", "←", 0.25, 0.25)}
                {keyBtn("Down", "↓", 0.45, 0.25)}
                {keyBtn("Right", "→", 0.65, 0.25)}
              </div>

              {/* Row 3: Social Deck (3 Stream-Deck style keys) */}
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { id: "GitHub", glyph: "GH", x: 0.25 },
                  { id: "LinkedIn", glyph: "in", x: 0.5 },
                  { id: "Email", glyph: "✉", x: 0.78 },
                ].map((s) => (
                  <motion.button
                    key={s.id}
                    type="button"
                    whileTap={{ y: 3, scale: 0.96 }}
                    onClick={() => state.triggerRecoil(s.x, 0.55, 1.0)}
                    className="relative flex h-12 items-center justify-center rounded-xl border border-white/12 bg-gradient-to-b from-[#33363a] to-[#1f2125] font-mono text-sm font-semibold text-zinc-200 shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),0_4px_0_#101214,0_6px_12px_rgba(0,0,0,0.6)] hover:brightness-110"
                  >
                    <span className="pointer-events-none absolute inset-x-2 top-1 h-[1px] rounded-full bg-white/25" />
                    <span className={isOn ? "opacity-95" : "opacity-35"}>{s.glyph}</span>
                  </motion.button>
                ))}
              </div>

              {/* Row 4: Thermal Printer (Download PDF + Status LED + Animated CV Receipt) */}
              <div className="relative grid grid-cols-[1.05fr_1fr] items-center gap-3 rounded-2xl border border-black/80 bg-[#141618] p-2.5 shadow-[inset_0_4px_12px_rgba(0,0,0,0.85)]">
                <div className="flex flex-col gap-1.5">
                  <motion.button
                    type="button"
                    whileTap={{ y: 2, scale: 0.97 }}
                    onClick={state.triggerPrinter}
                    className="rounded-lg border border-emerald-200/20 bg-gradient-to-b from-[#6e907f] via-[#537364] to-[#3f594d] px-2.5 py-2 font-mono text-[11px] font-medium text-zinc-100 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_3px_0_#24332c]"
                  >
                    Download PDF
                  </motion.button>
                  <div className="flex items-center justify-center gap-1.5 font-mono text-[9px] tracking-widest text-zinc-400">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        !isOn
                          ? "bg-zinc-700"
                          : state.printerState === "printing"
                            ? "animate-pulse bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.95)]"
                            : "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]"
                      }`}
                    />
                    <span>
                      {state.printerState === "printing"
                        ? "PRINTING"
                        : state.printerState === "printed" || state.printerState === "dropping"
                          ? "PRINTED"
                          : "READY"}
                    </span>
                  </div>
                </div>

                {/* Recessed Thermal Paper Slot + Sliding & Dropping CV Receipt */}
                <div className="relative h-12 rounded-lg border border-zinc-800 bg-[#0b0c0e] p-1.5 shadow-inner">
                  <div className="h-2 w-full rounded-full bg-black shadow-[inset_0_2px_4px_rgba(0,0,0,1)]" />
                  <div className="relative mx-auto -mt-1 w-[86%] overflow-visible">
                    <motion.div
                      animate={
                        state.printerState === "ready"
                          ? { height: 24, y: 0, rotate: 0, opacity: 1 }
                          : state.printerState === "printing"
                            ? { height: 74, y: 0, rotate: 0, opacity: 1 }
                            : state.printerState === "printed"
                              ? { height: 84, y: 2, rotate: -1, opacity: 1 }
                              : { height: 84, y: 68, rotate: 9, opacity: 0 }
                      }
                      transition={
                        state.printerState === "printing"
                          ? { duration: 1.25, ease: "linear" }
                          : state.printerState === "dropping"
                            ? { duration: 0.65, ease: "easeIn" }
                            : { duration: 0.25 }
                      }
                      className="overflow-hidden rounded-b-xs bg-[#e7e4dc] px-2 py-1 text-center font-mono text-zinc-900 shadow-[0_8px_18px_rgba(0,0,0,0.65)]"
                    >
                      <div className="text-[7px] font-bold tracking-wider">/Default</div>
                      <div className="text-[6px] font-semibold">KASRA KESHVARDOOST</div>
                      <div className="text-[5.5px] text-zinc-600">Software Engineer</div>
                      <div className="mt-1 border-t border-dashed border-zinc-400 pt-0.5 text-[6px] tracking-widest">
                        CURRICULUM VITAE
                      </div>
                      <div className="text-[9px] font-black tracking-tighter">CV ||||||||||</div>
                    </motion.div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
