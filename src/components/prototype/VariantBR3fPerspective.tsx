"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { Console3dAssembly } from "./Console3dHardwareMesh";
import type { ConsolePrototypeState } from "./useConsolePrototypeState";

interface VariantProps {
  state: ConsolePrototypeState;
}

/**
 * PROTOTYPE VARIANT B: Procedural Three.js (R3F) Full Perspective 3D Console.
 * Features studio perspective, subtle mouse parallax, procedural micro-grain PBR bump texture,
 * real physical glass Safety Cover, real rotating red Alert Beacon lights illuminating the chassis,
 * 3D Chassis Recoil springs, and DOM CRT Screen embedded via R3F <Html transform>.
 */
export function VariantBR3fPerspective({ state }: VariantProps) {
  return (
    <div className="relative h-[560px] w-full max-w-[920px] overflow-hidden rounded-3xl border border-zinc-800/80 bg-[radial-gradient(circle_at_50%_35%,#1a1d21_0%,#0b0c0e_72%)]">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 0.25, 9.8], fov: 34 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.42} />
        <directionalLight position={[4, 6, 7]} intensity={1.85} color="#f5f8ff" castShadow />
        <directionalLight position={[-6, -3, 4]} intensity={0.55} color="#86efac" />
        <pointLight position={[0, 4, 3]} intensity={0.9} color="#ffffff" />

        <Console3dAssembly state={state} embedCrtHtml enablePointerParallax />

        <ContactShadows position={[0, -2.9, 0]} opacity={0.65} scale={14} blur={2.4} far={4.5} />
      </Canvas>
    </div>
  );
}
