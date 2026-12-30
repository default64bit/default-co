"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";
import dynamic from "next/dynamic";
import { useHasWebGL2 } from "@/lib/webgl";
import { ConsoleShell } from "./ConsoleShell";
import { CrtGlassOverlay } from "./CrtGlassOverlay";

const ConsoleHardwareViewport = dynamic(
  () => import("./ConsoleHardwareViewport").then((m) => m.ConsoleHardwareViewport),
  { ssr: false },
);

export function ConsoleAppShell({ children }: { children: ReactNode }) {
  const hasWebGL = useHasWebGL2();
  return (
    <MotionConfig reducedMotion="user">
      <ConsoleShell
        HardwareViewport={hasWebGL ? ConsoleHardwareViewport : undefined}
        CrtOverlay={CrtGlassOverlay}
      >
        {children}
      </ConsoleShell>
    </MotionConfig>
  );
}
