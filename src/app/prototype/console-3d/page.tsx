"use client";

/**
 * PROTOTYPE PLAN:
 * Three structurally distinct 3D rendering approaches for the Console hardware slice
 * (matte grain chassis, Chassis Recoil, backlit keys, Power Switch + click-to-flip Safety Cover
 * + cycling red Alert Beacon, Signal Monitor, Thermal Printer CV Receipt, Text-Size Wheel,
 * and WebGL2 CRT glass overlay), switchable via `?variant=A|B|C` on `/prototype/console-3d`.
 *
 * Question settled: Should ADR-0003 choose Tactile CSS 3D + Motion (A), Procedural R3F
 * Perspective 3D (B), or Hybrid Orthographic R3F PBR + Native DOM CRT (C)?
 */

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PrototypeSwitcher, type PrototypeVariantMeta } from "@/components/prototype/PrototypeSwitcher";
import { useConsolePrototypeState } from "@/components/prototype/useConsolePrototypeState";
import { VariantACss3d } from "@/components/prototype/VariantACss3d";
import { VariantBR3fPerspective } from "@/components/prototype/VariantBR3fPerspective";
import { VariantCHybridPbr } from "@/components/prototype/VariantCHybridPbr";

const VARIANTS: readonly PrototypeVariantMeta[] = [
  { key: "A", label: "Tactile CSS 3D + Motion + SVG Grain" },
  { key: "B", label: "Procedural R3F Full 3D Perspective" },
  { key: "C", label: "Hybrid R3F PBR Hardware + Native DOM CRT" },
] as const;

function Console3dPrototypeInner() {
  const searchParams = useSearchParams();
  const raw = (searchParams.get("variant") ?? "A").toUpperCase();
  const variant = VARIANTS.some((v) => v.key === raw) ? raw : "A";
  const state = useConsolePrototypeState();

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-between bg-[#101113] px-4 pt-6 pb-24 text-zinc-100">
      {/* Header matching Figma /Default pixel branding */}
      <header className="flex flex-col items-center text-center">
        <h1 className="font-[family-name:var(--font-pixel)] text-4xl tracking-wider text-white sm:text-5xl">
          /Default
        </h1>
        <p className="mt-1 font-[family-name:var(--font-pixel)] text-sm tracking-wide text-zinc-400">
          Software Engineer 🚀
        </p>
      </header>

      {/* Active Variant Canvas / Hardware */}
      <section className="my-4 flex w-full flex-1 flex-col items-center justify-center">
        {variant === "A" && <VariantACss3d state={state} />}
        {variant === "B" && <VariantBR3fPerspective state={state} />}
        {variant === "C" && <VariantCHybridPbr state={state} />}
      </section>

      {/* Live State Surface (Prototype Rule 5: always surface state changes) */}
      <aside className="w-full max-w-[820px] rounded-xl border border-zinc-800/90 bg-zinc-950/90 px-4 py-2.5 font-mono text-[11px] text-zinc-400">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong className="text-zinc-200">Variant:</strong> {variant}
          </span>
          <span>
            <strong className="text-zinc-200">Power:</strong>{" "}
            <span className={state.power === "on" ? "text-emerald-400" : "text-amber-400"}>
              {state.power}
            </span>
          </span>
          <span>
            <strong className="text-zinc-200">Safety Cover:</strong>{" "}
            <span className={state.safetyCoverOpen ? "text-red-400" : "text-zinc-400"}>
              {state.safetyCoverOpen ? "OPEN (Alert Beacon ON)" : "CLOSED"}
            </span>
          </span>
          <span>
            <strong className="text-zinc-200">Signal:</strong> {state.signalMode}
          </span>
          <span>
            <strong className="text-zinc-200">Printer:</strong> {state.printerState}
          </span>
          <span>
            <strong className="text-zinc-200">Text:</strong> {["A-", "Med", "A+"][state.textSize]}
          </span>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-1.5 text-[10px] text-zinc-500">
          <span>{state.lastAction}</span>
          <span>
            Recoil rx:{state.recoil.rx.toFixed(1)}° ry:{state.recoil.ry.toFixed(1)}° · ←/→ switch
            variant
          </span>
        </div>
      </aside>

      <PrototypeSwitcher variants={VARIANTS} current={variant} />
    </main>
  );
}

export default function Console3dPrototypePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#101113] font-mono text-xs text-zinc-400">
          Loading 3D Console prototype...
        </div>
      }
    >
      <Console3dPrototypeInner />
    </Suspense>
  );
}
