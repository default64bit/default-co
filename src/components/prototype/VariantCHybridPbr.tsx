"use client";

import { useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { motion, useMotionValue, useSpring } from "motion/react";
import { Console3dAssembly } from "./Console3dHardwareMesh";
import { CrtGlassOverlay } from "./CrtGlassOverlay";
import { CrtTerminalContent } from "./CrtTerminalContent";
import type { ConsolePrototypeState } from "./useConsolePrototypeState";

interface VariantProps {
  state: ConsolePrototypeState;
}

const WORLD_WIDTH = 10.0;

function ResponsiveOrthoFit() {
  const { camera, size } = useThree();
  useEffect(() => {
    if ("isOrthographicCamera" in camera && camera.isOrthographicCamera) {
      camera.zoom = size.width / WORLD_WIDTH;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.width]);
  return null;
}

/**
 * PROTOTYPE VARIANT C: Hybrid Orthographic R3F PBR 3D Hardware + Crisp Native DOM CRT Screen.
 * Locks the orthographic R3F world width to 10.0 units so the native HTML CRT Screen sits
 * pixel-aligned inside the 3D bezel at every viewport size, with zero CSS3D text blur.
 */
export function VariantCHybridPbr({ state }: VariantProps) {
  const rxRaw = useMotionValue(0);
  const ryRaw = useMotionValue(0);
  const rotateX = useSpring(rxRaw, { stiffness: 260, damping: 18 });
  const rotateY = useSpring(ryRaw, { stiffness: 260, damping: 18 });

  useEffect(() => {
    if (state.recoil.seq === 0) return;
    rxRaw.set(state.recoil.rx * 0.72);
    ryRaw.set(state.recoil.ry * 0.72);
    const id = window.setTimeout(() => {
      rxRaw.set(0);
      ryRaw.set(0);
    }, 110);
    return () => window.clearTimeout(id);
  }, [state.recoil, rxRaw, ryRaw]);

  return (
    <div
      className="relative flex w-full max-w-[880px] items-center justify-center"
      style={{ perspective: "1400px" }}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-3xl border border-zinc-800/80 bg-[radial-gradient(circle_at_50%_35%,#191c20_0%,#0b0c0e_75%)]">
        {/* Orthographic R3F PBR 3D Hardware Layer */}
        <Canvas
          orthographic
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 0, 10], zoom: 88 }}
          gl={{ antialias: true, alpha: true }}
        >
          <ResponsiveOrthoFit />
          <ambientLight intensity={0.46} />
          <directionalLight position={[4, 6, 8]} intensity={1.9} color="#f5f8ff" castShadow />
          <directionalLight position={[-5, -4, 5]} intensity={0.5} color="#93c5fd" />
          <Console3dAssembly state={state} embedCrtHtml={false} enablePointerParallax={false} />
        </Canvas>

        {/* Razor-sharp Native DOM CRT Screen aligned to exact orthographic bezel coordinates */}
        <motion.div
          style={{
            rotateX,
            rotateY,
            left: "13.55%",
            top: "19.44%",
            width: "44.5%",
            height: "61.12%",
          }}
          className="absolute z-10 overflow-hidden rounded-[14px] shadow-[inset_0_0_24px_rgba(0,0,0,0.85)]"
        >
          <CrtTerminalContent state={state} />
          <CrtGlassOverlay power={state.power} alertActive={state.alertBeaconActive} />
        </motion.div>
      </div>
    </div>
  );
}
