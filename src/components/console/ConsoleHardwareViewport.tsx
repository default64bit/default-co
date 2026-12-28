"use client";

import { useSyncExternalStore } from "react";
import { Canvas } from "@react-three/fiber";
import type { ConsoleViewportProps } from "./ConsoleShell";
import { Console3dScene, ResponsiveOrthoCamera } from "./Console3dScene";

let cachedWebGLSupport: boolean | null = null;

function getWebGLSupportSnapshot(): boolean {
  if (cachedWebGLSupport !== null) return cachedWebGLSupport;
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const ctx =
      canvas.getContext("webgl2") ??
      canvas.getContext("webgl") ??
      canvas.getContext("experimental-webgl");
    cachedWebGLSupport = Boolean(ctx);
  } catch {
    cachedWebGLSupport = false;
  }
  return cachedWebGLSupport;
}

const subscribeNoop = () => () => {};
const getServerSnapshot = () => false;

/**
 * Thin visual WebGL/R3F adapter at the rendering boundary.
 * Gracefully no-ops in non-WebGL / jsdom environments while leaving all accessible
 * semantic DOM terminal & hardware controls fully interactive.
 */
export function ConsoleHardwareViewport({ state }: { state: ConsoleViewportProps }) {
  const hasWebGL = useSyncExternalStore(
    subscribeNoop,
    getWebGLSupportSnapshot,
    getServerSnapshot,
  );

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
