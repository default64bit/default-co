"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { ConsoleHardwareViewport } from "./ConsoleHardwareViewport";
import { ConsoleShell } from "./ConsoleShell";
import { CrtGlassOverlay } from "./CrtGlassOverlay";

export function ConsoleAppShell({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ConsoleShell
        HardwareViewport={ConsoleHardwareViewport}
        CrtOverlay={CrtGlassOverlay}
      >
        {children}
      </ConsoleShell>
    </MotionConfig>
  );
}
