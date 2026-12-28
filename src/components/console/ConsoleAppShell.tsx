"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { BootSequenceOverlay } from "./BootSequenceOverlay";
import { ConsoleHardwareViewport } from "./ConsoleHardwareViewport";
import { ConsoleShell } from "./ConsoleShell";
import { CrtGlassOverlay } from "./CrtGlassOverlay";

export function ConsoleAppShell({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ConsoleShell
        HardwareViewport={ConsoleHardwareViewport}
        CrtOverlay={CrtGlassOverlay}
        BootOverlay={BootSequenceOverlay}
      >
        {children}
      </ConsoleShell>
    </MotionConfig>
  );
}
