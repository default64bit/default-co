import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { PROFILE } from "@/content/site";
import type { PrinterState } from "@/lib/console/types";
import type { ConsoleHardwareState } from "./ConsoleShell";
import { RECEIPT_HEIGHT, receiptRestFed, sampleReceiptPose } from "./receiptMotion";

function useReceiptTexture(mobile: boolean) {
  const [paper, barcode, rule] = useTexture(
    ["receipt", "barcode", "perforation"].map(
      (name) => `/console/${mobile ? "mobile-" : ""}${name}.svg`,
    ),
  );
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 486;
    canvas.height = 621;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(3, 3);
    ctx.drawImage(paper.image as HTMLImageElement, 0, 0, 162, 207);
    ctx.fillStyle = "#2c2b28";
    ctx.textAlign = "center";
    ctx.font = "bold 22px monospace";
    ctx.fillText(PROFILE.brand, 81, 39);
    ctx.font = "bold 14px monospace";
    PROFILE.fullName
      .toUpperCase()
      .split(" ")
      .forEach((part, i) => ctx.fillText(part, 81, 72 + i * 18));
    ctx.font = "11px monospace";
    ctx.fillText(PROFILE.role, 81, 110);
    for (const y of [51, 126]) ctx.drawImage(rule.image as HTMLImageElement, 17, y, 128, 1.1);
    ctx.font = "bold 10px monospace";
    ctx.fillText("CURRICULUM VITAE", 81, 143);
    ctx.font = "bold 29px monospace";
    ctx.fillText("CV", 35, 181);
    ctx.drawImage(barcode.image as HTMLImageElement, 64, 160, 80, 21);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }, [paper, barcode, rule]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

export function Receipt({ state }: { state: ConsoleHardwareState }) {
  const { printerState, isMobileLayout: mobile, reducedMotion } = state;
  const {
    slot: [x, y, w, h],
    scale,
  } = state.layout;
  const texture = useReceiptTexture(mobile);
  const invalidate = useThree((s) => s.invalidate);
  const mesh = useRef<THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>>(null);
  const start = useRef(0);
  const prevState = useRef<PrinterState>(printerState);
  const reloading = useRef(false);
  const lastFed = useRef(receiptRestFed(mobile));
  const printStartFed = useRef<number | undefined>(undefined);

  useLayoutEffect(() => {
    const previous = prevState.current;
    prevState.current = printerState;
    start.current = performance.now();

    if (previous === "dropping" && printerState === "ready" && !reducedMotion) {
      reloading.current = true;
      lastFed.current = 0;
    } else if (printerState === "printing") {
      printStartFed.current = reloading.current ? lastFed.current : undefined;
      reloading.current = false;
    } else if (printerState !== "ready") {
      reloading.current = false;
      printStartFed.current = undefined;
    } else {
      reloading.current = false;
      printStartFed.current = undefined;
    }
    invalidate();
  }, [invalidate, printerState, reducedMotion]);

  useFrame(({ invalidate: requestFrame }) => {
    const slip = mesh.current;
    if (!slip) return;
    const t = Math.max(0, (performance.now() - start.current) / 1000);
    const pose = sampleReceiptPose({
      printerState,
      elapsedSeconds: t,
      reloading: reloading.current,
      mobile,
      reducedMotion,
      startFed: printStartFed.current,
    });
    lastFed.current = pose.fed;
    if (reloading.current && !pose.animating) {
      reloading.current = false;
    }

    const { position, uv } = slip.geometry.attributes;
    // UVs stay fixed on the paper. Rows still inside the slot collapse to its
    // top edge so both printing and post-drop reload emerge cleanly from the slot.
    for (let i = 0; i < position.count; i++) {
      const vx = uv.getX(i) - 0.5;
      const along = Math.max(0, pose.fed - uv.getY(i) * RECEIPT_HEIGHT);
      const u = along / RECEIPT_HEIGHT;
      const flutterWave =
        pose.flutter > 0
          ? pose.flutter * (0.75 * Math.sin(u * 5.8 + t * 11) + 0.45 * vx * Math.cos(u * 4.2 + t * 9))
          : 0;
      const bend = reducedMotion ? 0 : 0.85 * u + flutterWave;
      const zCurve = 28 * Math.sin(u * 3.1) + 32 * bend + 16 * pose.flutter * vx * u;
      position.setXYZ(
        i,
        vx * 162,
        -along * (1 - Math.min(0.35, bend * bend * 0.12)),
        zCurve,
      );
    }
    position.needsUpdate = true;
    slip.geometry.computeVertexNormals();
    slip.position.set(pose.posX, pose.posY, 0);
    slip.rotation.set(pose.rotX, pose.rotY, pose.rotZ);
    slip.material.opacity = pose.opacity;
    slip.visible = pose.opacity > 0.005;

    if (pose.animating) {
      requestFrame();
    }
  });

  return (
    <group position={[x + w / 2, -y - h * 0.42, 49]} scale={scale}>
      <mesh ref={mesh} frustumCulled={false}>
        <planeGeometry args={[162, 207, 4, 44]} />
        <meshStandardMaterial map={texture} transparent roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
