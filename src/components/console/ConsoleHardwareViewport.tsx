"use client";

import { Canvas } from "@react-three/fiber";
import { useHasWebGL } from "@/lib/webgl";
import type { ConsoleHardwareState } from "./ConsoleShell";
import { Console3dScene, ResponsiveOrthoCamera } from "./Console3dScene";

/**
 * Thin visual WebGL/R3F adapter at the rendering boundary.
 * Gracefully no-ops in non-WebGL / jsdom environments while leaving all accessible
 * semantic DOM terminal & hardware controls fully interactive.
 */
export function ConsoleHardwareViewport({ state }: { state: ConsoleHardwareState }) {
  const hasWebGL = useHasWebGL();

  if (!hasWebGL) {
    return null;
  }

  return (
    <div aria-hidden="true" className="absolute inset-0 z-0 h-full w-full">
      <Canvas
        orthographic
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 0, 10], zoom: 96 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ResponsiveOrthoCamera isMobileLayout={state.isMobileLayout} />
        <ambientLight intensity={0.48} />
        <directionalLight
          position={[4, 6, 8]}
          intensity={1.95}
          color="#f5f8ff"
          castShadow
        />
        <directionalLight position={[-5, -4, 5]} intensity={0.55} color="#93c5fd" />
        <Console3dScene state={state} />
      </Canvas>
    </div>
  );
}
