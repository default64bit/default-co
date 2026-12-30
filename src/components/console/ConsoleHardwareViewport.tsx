"use client";

import { Suspense, useState } from "react";
import { Canvas } from "@react-three/fiber";
import type { ConsoleHardwareState } from "./ConsoleShell";
import { Console3dScene } from "./Console3dScene";
import { units } from "./hardwareLayout";

export function ConsoleHardwareViewport({ state }: { state: ConsoleHardwareState }) {
  const [ready, setReady] = useState(false);

  const { width, height } = state.layout;
  // Leave space outside the case for the pop-up alert bulb, hinged guard, dial and falling receipt.
  const top = 96;
  const bottom = 245;
  return (
    <div
      aria-hidden="true"
      className={`hardware-scene ${ready ? "scene-ready" : ""}`}
      style={{ top: units(-top), width: "100%", height: units(height + top + bottom) }}
    >
      <Canvas
        orthographic
        flat
        frameloop="demand"
        dpr={[1, 2]}
        camera={{ position: [0, 0, 1000], near: 1, far: 2400 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={1.45} />
        <directionalLight position={[-350, 800, 620]} intensity={2.25} />
        <directionalLight position={[500, -360, 260]} intensity={0.45} color="#c7d7e8" />
        <Suspense fallback={null}>
          <group position={[-width / 2, (height + bottom - top) / 2, 0]}>
            <Console3dScene state={state} onReady={setReady} />
          </group>
        </Suspense>
      </Canvas>
    </div>
  );
}
