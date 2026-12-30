"use client";

import { useCallback, useState, type ComponentType } from "react";
import dynamic from "next/dynamic";
import type { AsciiObjectProps } from "@/components/canvasui/AsciiObject";
import { useHasWebGL2 } from "@/lib/webgl";
import { createCoffeeMugModel, MUG_CAMERA_DIRECTION } from "./coffeeMugModel";

const DynamicAsciiObject = dynamic(
  () => import("@/components/canvasui/AsciiObject").then((m) => m.AsciiObject),
  { ssr: false },
);

export const ASCII_MUG_FALLBACK = [
  "   (  ) (    ",
  "    )(   )   ",
  "  .-------.  ",
  " /~~~~~~~~~\\ ",
  " |'-------'|-.",
  " |  /D  :::| )",
  "  \\_____::/-'",
  "   `-----'   ",
].join("\n");

export interface MastheadAvatarProps {
  alt?: string;
  isMobileLayout?: boolean;
  /** Optional renderer override for tests or custom environments. */
  AsciiRenderer?: ComponentType<AsciiObjectProps>;
}

export function MastheadAvatar({
  alt = "Steaming 3D ASCII coffee mug",
  isMobileLayout = false,
  AsciiRenderer = DynamicAsciiObject,
}: MastheadAvatarProps) {
  const hasWebGL = useHasWebGL2();
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const handleError = useCallback(() => setStatus("failed"), []);
  const handleLoad = useCallback(() => setStatus("ready"), []);
  const useAscii = hasWebGL && status !== "failed";

  return (
    <div
      role="img"
      aria-label={alt}
      title={useAscii ? "Drag to rotate 3D coffee mug" : undefined}
      className="masthead-avatar-frame"
      data-renderer={useAscii ? "ascii" : "fallback"}
    >
      {(!useAscii || status !== "ready") && (
        <pre aria-hidden="true" className="masthead-avatar-fallback">
          {ASCII_MUG_FALLBACK}
        </pre>
      )}
      {useAscii && (
        <AsciiRenderer
          createModel={createCoffeeMugModel}
          ascii
          cellSize={isMobileLayout ? 3 : 4}
          cellAspect={2 / 3}
          charset=".:,-~^'!()+|/=*oOX%#@"
          colored
          contrast={1.15}
          edgeContrast={1.5}
          exposure={0.88}
          environmentIntensity={1.15}
          roughness={-1}
          background=""
          highlight="#e6ecea"
          scale={4}
          yOffset={-0.23}
          cameraDistance={3.55}
          cameraDirection={MUG_CAMERA_DIRECTION}
          floatIntensity={0.25}
          rotationIntensity={0.28}
          floatSpeed={1.25}
          orbit
          zoom={false}
          onLoad={handleLoad}
          onError={handleError}
          className="h-full w-full"
        />
      )}
    </div>
  );
}
