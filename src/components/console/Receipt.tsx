import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { PROFILE } from "@/content/site";
import type { ConsoleHardwareState } from "./ConsoleShell";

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
  const mesh = useRef<THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>>(null);
  const start = useRef(0);
  useLayoutEffect(() => {
    start.current = performance.now();
  }, [printerState]);

  useFrame(({ invalidate }) => {
    const slip = mesh.current;
    if (!slip) return;
    const t = Math.max(0, (performance.now() - start.current) / 1000);
    const dropping = printerState === "dropping";
    const drop = dropping && !reducedMotion ? Math.min(1, t / 0.56) : 0;
    const progress =
      printerState === "ready"
        ? 0
        : printerState === "printing" && !reducedMotion
          ? Math.min(1, Math.floor(t * 30) / 35)
          : 1;
    const fed = (mobile ? 116 : 88) + (mobile ? 91 : 119) * progress;
    const { position, uv } = slip.geometry.attributes;
    // UVs stay fixed on the paper. Rows still inside the slot collapse to its
    // top edge, instead of compressing the entire printed image during feed.
    for (let i = 0; i < position.count; i++) {
      const along = Math.max(0, fed - uv.getY(i) * 207);
      const u = along / 207;
      const bend = reducedMotion ? 0 : 0.85 * u + drop * Math.sin(u * 6 + t * 8);
      position.setXYZ(
        i,
        (uv.getX(i) - 0.5) * 162,
        -along * (1 - bend * bend * 0.12),
        28 * Math.sin(u * 3.1) + 32 * bend,
      );
    }
    position.needsUpdate = true;
    slip.geometry.computeVertexNormals();
    slip.position.y = -drop * drop * 270;
    slip.position.x = drop * 17;
    slip.rotation.z = -0.16 * drop;
    slip.rotation.x = drop * 0.62;
    slip.material.opacity = 1 - THREE.MathUtils.smoothstep(drop, 0.65, 1);
    if (!reducedMotion && ((dropping && drop < 1) || (printerState === "printing" && progress < 1)))
      invalidate();
  });

  return (
    <group position={[x + w / 2, -y - h * 0.42, 49]} scale={scale}>
      <mesh ref={mesh} frustumCulled={false}>
        <planeGeometry args={[162, 207, 1, 44]} />
        <meshStandardMaterial map={texture} transparent roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
