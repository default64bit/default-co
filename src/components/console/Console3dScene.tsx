"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox, Text } from "@react-three/drei";
import * as THREE from "three";
import type { ConsoleViewportProps } from "./ConsoleShell";
import type { KeypadKey, PrinterState, SignalMode } from "@/lib/console/types";

const DESKTOP_WORLD_WIDTH = 10.0;
const MOBILE_WORLD_WIDTH = 5.4;

export function ResponsiveOrthoCamera({ isMobileLayout }: { isMobileLayout: boolean }) {
  const lastZoomRef = useRef<number>(-1);

  useFrame(({ camera, size }) => {
    if ("isOrthographicCamera" in camera && camera.isOrthographicCamera) {
      const worldWidth = isMobileLayout ? MOBILE_WORLD_WIDTH : DESKTOP_WORLD_WIDTH;
      const targetZoom = size.width / worldWidth;
      if (Math.abs(targetZoom - lastZoomRef.current) > 0.01) {
        lastZoomRef.current = targetZoom;
        camera.zoom = targetZoom;
        camera.updateProjectionMatrix();
      }
    }
  });

  return null;
}

/**
 * Procedural bead-blasted matte graphite micro-grain texture (no external image payloads).
 */
function useMicroGrainTexture() {
  return useMemo(() => {
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const img = ctx.createImageData(size, size);
      let seed = 1337;
      const nextRand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 108 + Math.floor(nextRand() * 48);
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 3.2);
    return tex;
  }, []);
}

/**
 * Live pixelated LED-matrix plane for the recessed Signal Monitor behind ribbed glass.
 * Reacts to all 8 SignalMode states including red error glitch / X.
 */
function SignalMonitorPlane3D({
  args,
  position,
  mode,
  reducedMotion,
}: {
  args: [number, number];
  position: [number, number, number];
  mode: SignalMode;
  reducedMotion: boolean;
}) {
  const materialRef = useRef<THREE.MeshBasicMaterial>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textureRef = useRef<THREE.CanvasTexture | null>(null);
  const modeRef = useRef(mode);
  const reducedRef = useRef(reducedMotion);

  useEffect(() => {
    modeRef.current = mode;
    reducedRef.current = reducedMotion;
  }, [mode, reducedMotion]);

  useEffect(() => {
    const c = document.createElement("canvas");
    c.width = 224;
    c.height = 104;
    const t = new THREE.CanvasTexture(c);
    t.minFilter = THREE.NearestFilter;
    t.magFilter = THREE.NearestFilter;
    canvasRef.current = c;
    textureRef.current = t;
    if (materialRef.current) {
      materialRef.current.map = t;
      materialRef.current.needsUpdate = true;
    }
    return () => {
      t.dispose();
      textureRef.current = null;
      canvasRef.current = null;
    };
  }, []);

  useFrame(({ clock }) => {
    const canvas = canvasRef.current;
    const tex = textureRef.current;
    if (!canvas || !tex) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const t = reducedRef.current ? 0 : clock.getElapsedTime();
    const curMode = modeRef.current;
    const w = canvas.width;
    const h = canvas.height;
    const cols = 28;
    const rows = 13;
    const cellW = w / cols;
    const cellH = h / rows;
    const midY = (rows - 1) / 2;

    ctx.fillStyle = "#060709";
    ctx.fillRect(0, 0, w, h);

    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        let intensity = 0;
        let rgb = "255, 42, 68";

        if (curMode === "off") {
          intensity = 0;
        } else if (curMode === "error") {
          const dx = Math.abs(x - 13.5);
          const dy = Math.abs(y - midY);
          const isX = Math.abs(dx - dy) < 0.9 && dx <= 4.5;
          const glitchBand = !reducedRef.current && y === Math.floor((t * 18) % rows);
          if (isX) {
            intensity = 1.0;
          } else if (glitchBand && (x + Math.floor(t * 20)) % 3 === 0) {
            intensity = 0.42;
          }
          rgb = "255, 48, 64";
        } else if (curMode === "booting") {
          const isCorner = (x < 4 || x >= cols - 4) && (y < 3 || y >= rows - 3);
          const scanX = ((t * 26) % (cols + 8)) - 4;
          const wave = Math.exp(-Math.pow((x - scanX) * 0.45, 2));
          intensity = isCorner ? 0.95 : wave * 0.72;
          rgb = "235, 245, 255";
        } else if (curMode === "printing") {
          const barLen = reducedRef.current
            ? 14
            : Math.floor(((t * 14) % (cols - 6)) + 3);
          if (y >= 5 && y <= 7 && x >= 3 && x < 3 + barLen) {
            intensity = 0.95;
            rgb = "255, 168, 48";
          }
        } else if (curMode === "printed") {
          const check =
            (x === 10 && y === 7) ||
            (x === 11 && y === 8) ||
            (x === 12 && y === 9) ||
            (x === 13 && y === 8) ||
            (x === 14 && y === 7) ||
            (x === 15 && y === 6) ||
            (x === 16 && y === 5) ||
            (x === 17 && y === 4);
          if (check) {
            intensity = 1;
            rgb = "96, 230, 152";
          }
        } else if (curMode === "navigating") {
          const band = Math.abs(x - ((t * 34) % cols));
          if (band < 2.2) {
            intensity = 1 - band / 2.4;
            rgb = "110, 210, 255";
          }
        } else {
          const nx = (x / (cols - 1)) * 2 - 1;
          const env = Math.exp(-nx * nx * 3.1);
          const boost = curMode === "typing" ? 1.55 : 1.0;
          const freq = curMode === "typing" ? 8.5 : 3.2;
          const amp =
            env *
            boost *
            (0.45 +
              0.35 * Math.sin(x * 1.15 + t * freq) +
              0.22 * Math.cos(x * 2.1 - t * freq * 1.3)) *
            5.2;
          const dist = Math.abs(y - midY);
          if (dist <= Math.max(0.45, amp)) {
            intensity = Math.max(0.28, 1 - dist / (amp + 1.2));
          }
        }

        ctx.fillStyle = "rgba(255,255,255,0.03)";
        ctx.fillRect(x * cellW + 1.5, y * cellH + 1.8, cellW - 3.0, cellH - 3.6);
        if (intensity > 0.04) {
          ctx.fillStyle = `rgba(${rgb}, ${Math.min(1, intensity)})`;
          ctx.fillRect(x * cellW + 1.5, y * cellH + 1.8, cellW - 3.0, cellH - 3.6);
        }
      }
    }

    ctx.fillStyle = "rgba(255,255,255,0.035)";
    for (let gx = 0; gx < w; gx += 4) {
      ctx.fillRect(gx, 0, 1, h);
    }

    tex.needsUpdate = true;
  });

  return (
    <mesh position={position}>
      <planeGeometry args={args} />
      <meshBasicMaterial ref={materialRef} color="#ffffff" />
    </mesh>
  );
}

/**
 * Thermal CV Receipt canvas texture matching the spec copy exactly.
 */
function useReceiptTexture() {
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 340;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#efece3";
      ctx.fillRect(0, 0, c.width, c.height);

      // Subtle thermal paper grain header border
      ctx.fillStyle = "#18181b";
      ctx.fillRect(20, 18, 216, 4);

      ctx.textAlign = "center";
      ctx.font = "bold 30px monospace";
      ctx.fillText("/Default", 128, 62);

      ctx.font = "bold 17px monospace";
      ctx.fillText("KASRA KESHVARDOOST", 128, 108);

      ctx.fillStyle = "#52525b";
      ctx.font = "14px monospace";
      ctx.fillText("Software Engineer", 128, 134);

      ctx.strokeStyle = "#a1a1aa";
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(22, 166);
      ctx.lineTo(234, 166);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#18181b";
      ctx.font = "bold 15px monospace";
      ctx.fillText("CURRICULUM VITAE", 128, 204);

      ctx.font = "900 30px monospace";
      ctx.fillText("CV ||||||||", 128, 258);

      ctx.fillStyle = "#71717a";
      ctx.font = "11px monospace";
      ctx.fillText("default.co // STATIC PDF", 128, 304);
    }
    return new THREE.CanvasTexture(c);
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

function setPointerCursor(active: boolean) {
  if (typeof document !== "undefined") {
    document.body.style.cursor = active ? "pointer" : "auto";
  }
}

function KeyCap3D({
  position,
  size,
  label,
  accent = "default",
  pressed,
  powered,
  onPress,
}: {
  position: [number, number, number];
  size: [number, number, number];
  label: string;
  accent?: "default" | "enter" | "social";
  pressed: boolean;
  powered: boolean;
  onPress: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const targetZ = pressed ? position[2] - 0.085 : position[2];

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    groupRef.current.position.z = THREE.MathUtils.lerp(
      groupRef.current.position.z,
      targetZ,
      Math.min(1, delta * 26),
    );
  });

  const baseColor =
    accent === "enter" ? "#466e5c" : accent === "social" ? "#1c1f24" : "#26292e";
  const emissive =
    accent === "enter" ? "#1d3d2f" : accent === "social" ? "#151922" : "#111419";

  return (
    <group
      ref={groupRef}
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onPress();
      }}
      onPointerOver={() => setPointerCursor(true)}
      onPointerOut={() => setPointerCursor(false)}
    >
      {/* Keycap body with clearcoat sheen */}
      <RoundedBox args={size} radius={0.075} smoothness={4} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={baseColor}
          roughness={accent === "social" ? 0.14 : 0.28}
          metalness={0.08}
          clearcoat={accent === "social" ? 1.0 : 0.85}
          clearcoatRoughness={0.14}
          emissive={emissive}
          emissiveIntensity={pressed ? 1.7 : powered ? 0.52 : 0.04}
        />
      </RoundedBox>
      {/* Recessed inner legend dish */}
      <Text
        position={[0, 0, size[2] / 2 + 0.012]}
        fontSize={label.length > 5 ? 0.105 : label.length > 3 ? 0.13 : 0.175}
        color={powered ? "#f4f4f5" : "#52525b"}
        anchorX="center"
        anchorY="middle"
      >
        {label}
      </Text>
    </group>
  );
}

/**
 * Subdivided curling 3D Thermal Printer CV Receipt mesh that feeds out with natural curl
 * and drops downward with gravity/tumble when finished.
 */
function CurlingReceipt3D({
  basePosition,
  printerState,
  receiptTex,
  reducedMotion,
}: {
  basePosition: [number, number, number];
  printerState: PrinterState;
  receiptTex: THREE.CanvasTexture;
  reducedMotion: boolean;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const progressRef = useRef(0);
  const dropVelRef = useRef(0);
  const dropOffsetRef = useRef(0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const mesh = meshRef.current;
    if (!mesh) return;

    const targetFeed =
      printerState === "ready"
        ? 0.18
        : printerState === "printing"
          ? 0.82
          : printerState === "printed"
            ? 1.0
            : 1.0;

    progressRef.current = THREE.MathUtils.lerp(
      progressRef.current,
      targetFeed,
      Math.min(1, dt * (printerState === "printing" ? 2.8 : 7.5)),
    );

    if (printerState === "dropping" && !reducedMotion) {
      dropVelRef.current += 9.5 * dt;
      dropOffsetRef.current += dropVelRef.current * dt;
    } else {
      dropVelRef.current = 0;
      dropOffsetRef.current = THREE.MathUtils.lerp(
        dropOffsetRef.current,
        0,
        Math.min(1, dt * 12),
      );
    }

    // Apply physical outward paper curl to vertex Z positions on the mesh geometry
    const pos = mesh.geometry.attributes.position;
    if (pos) {
      const curlAmount = reducedMotion ? 0 : 0.18 * progressRef.current;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const t = (0.61 - y) / 1.22;
        const zCurl = Math.sin(t * Math.PI * 0.85) * curlAmount;
        pos.setZ(i, zCurl);
      }
      pos.needsUpdate = true;
    }

    mesh.position.set(
      basePosition[0],
      basePosition[1] - progressRef.current * 0.66 - dropOffsetRef.current,
      basePosition[2],
    );
    mesh.rotation.x = printerState === "dropping" ? 0.45 : 0.08 * progressRef.current;
    mesh.rotation.z =
      printerState === "dropping" && !reducedMotion
        ? -0.22 * Math.min(1, dropOffsetRef.current)
        : 0;
  });

  return (
    <mesh ref={meshRef} position={basePosition} castShadow>
      <planeGeometry args={[0.96, 1.22, 1, 16]} />
      <meshStandardMaterial
        map={receiptTex}
        roughness={0.92}
        side={THREE.DoubleSide}
        transparent
        opacity={printerState === "dropping" ? 0.55 : 1}
      />
    </mesh>
  );
}

/**
 * Knurled Text-Size Wheel with machined detent ribs (`A-` / `A+`).
 */
function TextSizeWheel3D({
  position,
  horizontal = false,
  textSize,
  onStep,
}: {
  position: [number, number, number];
  horizontal?: boolean;
  textSize: number;
  onStep: (delta: -1 | 1) => void;
}) {
  const wheelRef = useRef<THREE.Group>(null);

  useFrame((_, rawDelta) => {
    if (!wheelRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    const targetRot = (textSize - 1) * 0.62;
    if (horizontal) {
      wheelRef.current.rotation.y = THREE.MathUtils.lerp(
        wheelRef.current.rotation.y,
        targetRot,
        Math.min(1, dt * 14),
      );
    } else {
      wheelRef.current.rotation.x = THREE.MathUtils.lerp(
        wheelRef.current.rotation.x,
        targetRot,
        Math.min(1, dt * 14),
      );
    }
  });

  const ribCount = 12;

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        const nextDelta: -1 | 1 = textSize === 2 ? -1 : 1;
        onStep(nextDelta);
      }}
      onPointerOver={() => setPointerCursor(true)}
      onPointerOut={() => setPointerCursor(false)}
    >
      {/* Recessed mounting collar */}
      <RoundedBox
        args={horizontal ? [1.28, 0.24, 0.44] : [0.24, 1.28, 0.44]}
        radius={0.05}
        smoothness={3}
      >
        <meshStandardMaterial color="#111316" roughness={0.8} metalness={0.3} />
      </RoundedBox>

      {/* Rotating knurled cylinder with 12 physical ribs */}
      <group ref={wheelRef}>
        <mesh rotation={horizontal ? [0, 0, Math.PI / 2] : [0, 0, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 0.96, 20]} />
          <meshStandardMaterial color="#343840" roughness={0.42} metalness={0.45} />
        </mesh>
        {Array.from({ length: ribCount }).map((_, idx) => {
          const angle = (idx / ribCount) * Math.PI * 2;
          const r = 0.168;
          return horizontal ? (
            <mesh
              key={idx}
              position={[0, Math.cos(angle) * r, Math.sin(angle) * r]}
              rotation={[angle, 0, 0]}
            >
              <boxGeometry args={[0.88, 0.028, 0.028]} />
              <meshStandardMaterial color="#525866" roughness={0.35} metalness={0.6} />
            </mesh>
          ) : (
            <mesh
              key={idx}
              position={[Math.cos(angle) * r, 0, Math.sin(angle) * r]}
              rotation={[0, -angle, 0]}
            >
              <boxGeometry args={[0.028, 0.88, 0.028]} />
              <meshStandardMaterial color="#525866" roughness={0.35} metalness={0.6} />
            </mesh>
          );
        })}
      </group>

      {/* Engraved A+ / A- markers */}
      <Text
        position={horizontal ? [-0.82, 0.02, 0.24] : [-0.04, -0.82, 0.24]}
        fontSize={0.14}
        color="#a1a1aa"
      >
        A-
      </Text>
      <Text
        position={horizontal ? [0.82, 0.02, 0.24] : [-0.04, 0.82, 0.24]}
        fontSize={0.14}
        color="#a1a1aa"
      >
        A+
      </Text>
    </group>
  );
}

/**
 * Procedural 3D Console Assembly supporting both Desktop Landscape and Mobile Portrait layouts.
 * Zero continuous mouse-hover parallax tilt — strictly click/keypress Chassis Recoil springs.
 */
export function Console3dScene({ state }: { state: ConsoleViewportProps }) {
  const chassisRef = useRef<THREE.Group>(null);
  const coverHingeRef = useRef<THREE.Group>(null);
  const rockerRef = useRef<THREE.Group>(null);
  const beaconSpinRef = useRef<THREE.Group>(null);

  const recoilCur = useRef({ rx: 0, ry: 0, tz: 0, vx: 0, vy: 0, vz: 0 });
  const lastRecoilSeq = useRef(0);

  const grainTex = useMicroGrainTexture();
  const receiptTex = useReceiptTexture();

  const isOn = state.power !== "off";
  const alertPulse = state.alertBeaconActive ? 1 : 0;

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);

    if (state.recoil.seq !== lastRecoilSeq.current) {
      lastRecoilSeq.current = state.recoil.seq;
      if (!state.reducedMotion) {
        recoilCur.current.vx += THREE.MathUtils.degToRad(state.recoil.rx) * 18;
        recoilCur.current.vy += THREE.MathUtils.degToRad(state.recoil.ry) * 18;
        recoilCur.current.vz += (state.recoil.tz / 100) * 14;
      }
    }

    // Damped spring back to rest (zero hover parallax)
    const k = 155;
    const damping = 14.5;
    const s = recoilCur.current;
    s.vx += ((0 - s.rx) * k - s.vx * damping) * dt;
    s.vy += ((0 - s.ry) * k - s.vy * damping) * dt;
    s.vz += ((0 - s.tz) * k - s.vz * damping) * dt;
    s.rx += s.vx * dt;
    s.ry += s.vy * dt;
    s.tz += s.vz * dt;

    if (chassisRef.current) {
      chassisRef.current.rotation.x = state.reducedMotion ? 0 : s.rx;
      chassisRef.current.rotation.y = state.reducedMotion ? 0 : s.ry;
      chassisRef.current.position.z = state.reducedMotion ? 0 : s.tz;
    }

    if (coverHingeRef.current) {
      const targetAngle = state.safetyCoverOpen ? -2.08 : 0;
      coverHingeRef.current.rotation.x = THREE.MathUtils.lerp(
        coverHingeRef.current.rotation.x,
        targetAngle,
        Math.min(1, dt * (state.reducedMotion ? 30 : 11)),
      );
    }

    if (rockerRef.current) {
      const targetTilt = isOn ? -0.34 : 0.34;
      rockerRef.current.rotation.x = THREE.MathUtils.lerp(
        rockerRef.current.rotation.x,
        targetTilt,
        Math.min(1, dt * 18),
      );
    }

    if (beaconSpinRef.current) {
      beaconSpinRef.current.rotation.z = state.reducedMotion
        ? 0
        : clock.getElapsedTime() * 5.6;
    }
  });

  const openSocial = (channel: "github" | "linkedin" | "email") => {
    state.onSocialAction(channel);
    if (typeof window === "undefined") return;
    if (channel === "github") {
      window.open("https://github.com/default64bit", "_blank", "noopener,noreferrer");
    } else if (channel === "linkedin") {
      window.open("https://linkedin.com/in/default64bit", "_blank", "noopener,noreferrer");
    } else {
      window.location.href = "mailto:kasra@default.co";
    }
  };

  if (state.isMobileLayout) {
    // Portrait Mobile Console Layout:
    // Top-edge Text-Size Wheel, top Signal Monitor + Power Switch, middle CRT Screen,
    // lower Navigation Keypad, Social Deck, and Thermal Printer
    return (
      <group ref={chassisRef}>
        <RoundedBox args={[4.95, 8.85, 0.68]} radius={0.34} smoothness={6} castShadow receiveShadow>
          <meshStandardMaterial
            color="#1f2125"
            roughness={0.82}
            metalness={0.16}
            bumpMap={grainTex}
            bumpScale={0.015}
          />
        </RoundedBox>

        {/* Top-edge horizontal Text-Size Wheel */}
        <TextSizeWheel3D
          position={[0, 4.42, 0.05]}
          horizontal
          textSize={state.textSize}
          onStep={state.onStepTextSize}
        />

        {/* Top row: Signal Monitor (left) + Power Switch & Alert Beacon (right) */}
        <group position={[-0.78, 3.45, 0.36]}>
          <RoundedBox args={[2.35, 1.05, 0.14]} radius={0.1} smoothness={4}>
            <meshStandardMaterial color="#121417" roughness={0.65} metalness={0.2} />
          </RoundedBox>
          <SignalMonitorPlane3D
            position={[0, 0, 0.08]}
            args={[2.12, 0.84]}
            mode={state.signalMode}
            reducedMotion={state.reducedMotion}
          />
        </group>

        <group position={[1.42, 3.45, 0.38]}>
          <RoundedBox args={[1.42, 1.08, 0.16]} radius={0.1} smoothness={4}>
            <meshStandardMaterial color="#14161a" roughness={0.7} />
          </RoundedBox>
          {/* Red Alert Beacon Dome */}
          <group position={[-0.44, 0.32, 0.1]}>
            <mesh>
              <sphereGeometry args={[0.11, 16, 16]} />
              <meshStandardMaterial
                color={alertPulse ? "#ff2a3c" : "#3f1419"}
                emissive={alertPulse ? "#ff1728" : "#000000"}
                emissiveIntensity={alertPulse ? 3.2 : 0}
              />
            </mesh>
            {alertPulse > 0 ? (
              <group ref={beaconSpinRef}>
                <pointLight position={[0.4, 0, 0.5]} color="#ff1e2d" intensity={6.5} distance={6.5} />
              </group>
            ) : null}
          </group>
          {/* Power Rocker */}
          <group
            ref={rockerRef}
            position={[0.16, -0.04, 0.14]}
            onClick={(e) => {
              e.stopPropagation();
              state.onTogglePowerSwitch();
            }}
            onPointerOver={() => setPointerCursor(true)}
            onPointerOut={() => setPointerCursor(false)}
          >
            <RoundedBox args={[0.56, 0.62, 0.22]} radius={0.05} smoothness={3} castShadow>
              <meshPhysicalMaterial
                color="#d92b3a"
                roughness={0.26}
                clearcoat={0.9}
                emissive="#8a1019"
                emissiveIntensity={isOn ? 0.5 : 0.12}
              />
            </RoundedBox>
          </group>
          {/* Hinged Glass Safety Cover */}
          <group
            ref={coverHingeRef}
            position={[0.16, 0.36, 0.25]}
            onClick={(e) => {
              e.stopPropagation();
              state.onToggleSafetyCover();
            }}
            onPointerOver={() => setPointerCursor(true)}
            onPointerOut={() => setPointerCursor(false)}
          >
            <RoundedBox position={[0, -0.38, 0.1]} args={[0.76, 0.84, 0.1]} radius={0.05} smoothness={3}>
              <meshPhysicalMaterial
                color="#e2e8f0"
                transparent
                opacity={0.34}
                roughness={0.08}
                clearcoat={1}
              />
            </RoundedBox>
          </group>
        </group>

        {/* Middle Recessed CRT Screen Bezel */}
        <RoundedBox args={[4.48, 3.55, 0.18]} radius={0.2} smoothness={5} position={[0, 0.92, 0.3]}>
          <meshStandardMaterial color="#0b0d10" roughness={0.6} metalness={0.25} />
        </RoundedBox>

        {/* Lower Navigation Keypad */}
        <group position={[0, -1.62, 0.42]}>
          {(
            [
              ["Esc", [-1.42, 0.36, 0], [1.22, 0.52, 0.18]],
              ["Up", [0, 0.36, 0], [1.22, 0.52, 0.18]],
              ["Clear", [1.42, 0.36, 0], [1.22, 0.52, 0.18]],
              ["Left", [-1.42, -0.26, 0], [1.22, 0.52, 0.18]],
              ["Down", [0, -0.26, 0], [1.22, 0.52, 0.18]],
              ["Right", [1.42, -0.26, 0], [1.22, 0.52, 0.18]],
              ["Enter", [0, -0.88, 0], [2.6, 0.48, 0.18]],
            ] as Array<[KeypadKey, [number, number, number], [number, number, number]]>
          ).map(([key, pos, sz]) => (
            <KeyCap3D
              key={key}
              position={pos}
              size={sz}
              label={
                key === "Up"
                  ? "↑"
                  : key === "Down"
                    ? "↓"
                    : key === "Left"
                      ? "←"
                      : key === "Right"
                        ? "→"
                        : key
              }
              accent={key === "Enter" ? "enter" : "default"}
              pressed={Boolean(state.activeKeys[key])}
              powered={isOn}
              onPress={() => state.onPressKeypad(key)}
            />
          ))}
        </group>

        {/* Social Deck */}
        <group position={[-0.95, -3.35, 0.42]}>
          <KeyCap3D
            position={[-0.86, 0, 0]}
            size={[0.74, 0.56, 0.16]}
            label="GH"
            accent="social"
            pressed={false}
            powered={isOn}
            onPress={() => openSocial("github")}
          />
          <KeyCap3D
            position={[0, 0, 0]}
            size={[0.74, 0.56, 0.16]}
            label="IN"
            accent="social"
            pressed={false}
            powered={isOn}
            onPress={() => openSocial("linkedin")}
          />
          <KeyCap3D
            position={[0.86, 0, 0]}
            size={[0.74, 0.56, 0.16]}
            label="@"
            accent="social"
            pressed={false}
            powered={isOn}
            onPress={() => openSocial("email")}
          />
        </group>

        {/* Thermal Printer */}
        <group position={[1.38, -3.35, 0.42]}>
          <KeyCap3D
            position={[0, 0, 0]}
            size={[1.48, 0.56, 0.18]}
            label="PDF CV"
            accent="enter"
            pressed={state.printerState === "printing"}
            powered={isOn}
            onPress={state.onTriggerPrinter}
          />
        </group>
      </group>
    );
  }

  // Desktop Landscape Console Layout (16:10, WORLD_WIDTH = 10.0)
  return (
    <group ref={chassisRef}>
      {/* Main Bead-Blasted Matte Micro-Grain Industrial Console Body (No cooling grilles) */}
      <RoundedBox args={[8.5, 5.05, 0.74]} radius={0.38} smoothness={6} castShadow receiveShadow>
        <meshStandardMaterial
          color="#1f2125"
          roughness={0.82}
          metalness={0.16}
          bumpMap={grainTex}
          bumpScale={0.016}
        />
      </RoundedBox>

      {/* Subtle Chamfered Perimeter Trim */}
      <RoundedBox args={[8.22, 4.78, 0.76]} radius={0.32} smoothness={5} position={[0, 0, -0.01]}>
        <meshStandardMaterial color="#181a1e" roughness={0.68} metalness={0.24} />
      </RoundedBox>

      {/* Left-Edge Knurled Text-Size Wheel (A- / A+) */}
      <TextSizeWheel3D
        position={[-4.26, 0.0, 0.04]}
        textSize={state.textSize}
        onStep={state.onStepTextSize}
      />

      {/* Left Recessed CRT Screen Bezel (aligned precisely with native DOM CRT Screen) */}
      <group position={[-1.42, 0.0, 0.3]}>
        <RoundedBox args={[4.76, 4.14, 0.22]} radius={0.24} smoothness={5} receiveShadow>
          <meshStandardMaterial color="#121417" roughness={0.55} metalness={0.26} />
        </RoundedBox>
        <mesh position={[0, 0, 0.115]}>
          <planeGeometry args={[4.46, 3.84]} />
          <meshStandardMaterial color="#050608" roughness={0.9} />
        </mesh>
      </group>

      {/* Upper-Right: Recessed Pixelated LED-Matrix Signal Monitor behind ribbed glass */}
      <group position={[1.95, 1.48, 0.36]}>
        <RoundedBox args={[1.66, 1.02, 0.14]} radius={0.12} smoothness={4}>
          <meshStandardMaterial color="#111317" roughness={0.58} metalness={0.26} />
        </RoundedBox>
        <SignalMonitorPlane3D
          position={[0, 0, 0.08]}
          args={[1.48, 0.82]}
          mode={state.signalMode}
          reducedMotion={state.reducedMotion}
        />
        {/* Subtle ribbed glass front cover */}
        <mesh position={[0, 0, 0.092]}>
          <planeGeometry args={[1.5, 0.84]} />
          <meshPhysicalMaterial
            color="#d4e4f7"
            transparent
            opacity={0.12}
            roughness={0.08}
            clearcoat={1}
          />
        </mesh>
      </group>

      {/* Upper-Right: Power Switch + Hinged Glass Safety Cover + Cycling Red Alert Beacon */}
      <group position={[3.38, 1.48, 0.36]}>
        <RoundedBox args={[1.08, 1.06, 0.16]} radius={0.12} smoothness={4}>
          <meshStandardMaterial color="#14161a" roughness={0.68} metalness={0.24} />
        </RoundedBox>

        {/* Power status LED */}
        <mesh position={[-0.36, 0.34, 0.1]}>
          <sphereGeometry args={[0.048, 14, 14]} />
          <meshStandardMaterial
            color={isOn ? "#34d399" : "#27272a"}
            emissive={isOn ? "#10b981" : "#000000"}
            emissiveIntensity={isOn ? 2.6 : 0}
          />
        </mesh>

        {/* Cycling Red Alert Beacon Dome + Rotating Dual-Beam Red Light */}
        <group position={[0.34, 0.34, 0.11]}>
          <mesh>
            <cylinderGeometry args={[0.095, 0.11, 0.08, 16]} />
            <meshStandardMaterial color="#27272a" roughness={0.45} metalness={0.6} />
          </mesh>
          <mesh position={[0, 0, 0.065]}>
            <sphereGeometry args={[0.09, 16, 16]} />
            <meshPhysicalMaterial
              color={alertPulse ? "#ff2436" : "#421116"}
              emissive={alertPulse ? "#ff1728" : "#000000"}
              emissiveIntensity={alertPulse ? 3.5 : 0}
              roughness={0.14}
              clearcoat={1}
            />
          </mesh>
          {alertPulse > 0 ? (
            <group ref={beaconSpinRef}>
              <pointLight
                position={[0.45, 0, 0.65]}
                color="#ff1a2a"
                intensity={8.5}
                distance={7.5}
              />
              <pointLight
                position={[-0.45, 0, 0.55]}
                color="#ff2a3c"
                intensity={5.5}
                distance={6.0}
              />
            </group>
          ) : null}
        </group>

        {/* Metallic Guard Rails flanking the Power Switch */}
        <mesh position={[-0.38, -0.06, 0.12]}>
          <boxGeometry args={[0.06, 0.64, 0.12]} />
          <meshStandardMaterial color="#525866" roughness={0.3} metalness={0.8} />
        </mesh>
        <mesh position={[0.38, -0.06, 0.12]}>
          <boxGeometry args={[0.06, 0.64, 0.12]} />
          <meshStandardMaterial color="#525866" roughness={0.3} metalness={0.8} />
        </mesh>

        {/* 3D Red Chamfered Power Switch Rocker */}
        <group
          ref={rockerRef}
          position={[0, -0.06, 0.15]}
          onClick={(e) => {
            e.stopPropagation();
            state.onTogglePowerSwitch();
          }}
          onPointerOver={() => setPointerCursor(true)}
          onPointerOut={() => setPointerCursor(false)}
        >
          <RoundedBox args={[0.58, 0.64, 0.24]} radius={0.05} smoothness={4} castShadow>
            <meshPhysicalMaterial
              color="#dc2626"
              roughness={0.22}
              metalness={0.08}
              clearcoat={0.95}
              emissive="#991b1b"
              emissiveIntensity={isOn ? 0.55 : 0.12}
            />
          </RoundedBox>
          <Text position={[0, 0.16, 0.13]} fontSize={0.095} color="#fff1f2">
            ON
          </Text>
          <Text position={[0, -0.16, 0.13]} fontSize={0.095} color="#fecdd3">
            OFF
          </Text>
        </group>

        {/* Hinged Transparent Glass Safety Cover */}
        <group
          ref={coverHingeRef}
          position={[0, 0.34, 0.25]}
          onClick={(e) => {
            e.stopPropagation();
            state.onToggleSafetyCover();
          }}
          onPointerOver={() => setPointerCursor(true)}
          onPointerOut={() => setPointerCursor(false)}
        >
          {/* Machined hinge pin */}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.04, 0.04, 0.72, 12]} />
            <meshStandardMaterial color="#71717a" roughness={0.3} metalness={0.85} />
          </mesh>
          {/* Transparent glass hood */}
          <RoundedBox
            position={[0, -0.39, 0.08]}
            args={[0.78, 0.84, 0.12]}
            radius={0.06}
            smoothness={4}
          >
            <meshPhysicalMaterial
              color={state.safetyCoverOpen ? "#fecaca" : "#e2e8f0"}
              transparent
              opacity={0.32}
              roughness={0.06}
              metalness={0.05}
              clearcoat={1}
            />
          </RoundedBox>
        </group>
      </group>

      {/* Middle-Right: 7-Key Sculpted Navigation Keypad */}
      <group position={[2.52, 0.06, 0.42]}>
        <RoundedBox args={[2.84, 1.56, 0.08]} radius={0.14} smoothness={4} position={[0, 0, -0.06]}>
          <meshStandardMaterial color="#131519" roughness={0.78} metalness={0.2} />
        </RoundedBox>
        <KeyCap3D
          position={[-0.86, 0.46, 0.04]}
          size={[0.8, 0.44, 0.18]}
          label="Esc"
          pressed={Boolean(state.activeKeys.Esc)}
          powered={isOn}
          onPress={() => state.onPressKeypad("Esc")}
        />
        <KeyCap3D
          position={[0.0, 0.46, 0.04]}
          size={[0.8, 0.44, 0.18]}
          label="↑"
          pressed={Boolean(state.activeKeys.Up)}
          powered={isOn}
          onPress={() => state.onPressKeypad("Up")}
        />
        <KeyCap3D
          position={[0.86, 0.46, 0.04]}
          size={[0.8, 0.44, 0.18]}
          label="Clear"
          pressed={Boolean(state.activeKeys.Clear)}
          powered={isOn}
          onPress={() => state.onPressKeypad("Clear")}
        />
        <KeyCap3D
          position={[-0.86, -0.04, 0.04]}
          size={[0.8, 0.44, 0.18]}
          label="←"
          pressed={Boolean(state.activeKeys.Left)}
          powered={isOn}
          onPress={() => state.onPressKeypad("Left")}
        />
        <KeyCap3D
          position={[0.0, -0.04, 0.04]}
          size={[0.8, 0.44, 0.18]}
          label="↓"
          pressed={Boolean(state.activeKeys.Down)}
          powered={isOn}
          onPress={() => state.onPressKeypad("Down")}
        />
        <KeyCap3D
          position={[0.86, -0.04, 0.04]}
          size={[0.8, 0.44, 0.18]}
          label="→"
          pressed={Boolean(state.activeKeys.Right)}
          powered={isOn}
          onPress={() => state.onPressKeypad("Right")}
        />
        <KeyCap3D
          position={[0.0, -0.52, 0.04]}
          size={[2.52, 0.42, 0.18]}
          label="Enter"
          accent="enter"
          pressed={Boolean(state.activeKeys.Enter)}
          powered={isOn}
          onPress={() => state.onPressKeypad("Enter")}
        />
      </group>

      {/* Lower-Middle Right: 3-Key Stream-Deck Style Social Deck */}
      <group position={[2.52, -1.06, 0.42]}>
        <KeyCap3D
          position={[-0.86, 0, 0.04]}
          size={[0.82, 0.46, 0.16]}
          label="GitHub"
          accent="social"
          pressed={false}
          powered={isOn}
          onPress={() => openSocial("github")}
        />
        <KeyCap3D
          position={[0, 0, 0.04]}
          size={[0.82, 0.46, 0.16]}
          label="LinkedIn"
          accent="social"
          pressed={false}
          powered={isOn}
          onPress={() => openSocial("linkedin")}
        />
        <KeyCap3D
          position={[0.86, 0, 0.04]}
          size={[0.82, 0.46, 0.16]}
          label="Email"
          accent="social"
          pressed={false}
          powered={isOn}
          onPress={() => openSocial("email")}
        />
      </group>

      {/* Lower-Right: Thermal Printer + Status LED + Serrated Slot + Curling 3D CV Receipt */}
      <group position={[2.52, -1.86, 0.38]}>
        <RoundedBox args={[2.84, 0.88, 0.16]} radius={0.14} smoothness={4}>
          <meshStandardMaterial color="#14161a" roughness={0.72} metalness={0.22} />
        </RoundedBox>

        <KeyCap3D
          position={[-0.68, 0.06, 0.12]}
          size={[1.26, 0.46, 0.18]}
          label="Download PDF"
          accent="enter"
          pressed={state.printerState === "printing"}
          powered={isOn}
          onPress={state.onTriggerPrinter}
        />

        {/* Printer Status LED + Label */}
        <mesh position={[-1.16, -0.27, 0.1]}>
          <sphereGeometry args={[0.044, 14, 14]} />
          <meshStandardMaterial
            color={
              !isOn
                ? "#27272a"
                : state.printerState === "printing"
                  ? "#fbbf24"
                  : "#34d399"
            }
            emissive={
              !isOn
                ? "#000000"
                : state.printerState === "printing"
                  ? "#f59e0b"
                  : "#10b981"
            }
            emissiveIntensity={2.4}
          />
        </mesh>
        <Text
          position={[-0.68, -0.27, 0.1]}
          fontSize={0.095}
          color={
            !isOn
              ? "#52525b"
              : state.printerState === "printing"
                ? "#fbbf24"
                : "#6ee7b7"
          }
          anchorX="center"
        >
          {state.printerState === "printing"
            ? "PRINTING"
            : state.printerState === "printed"
              ? "PRINTED"
              : "READY"}
        </Text>

        {/* Recessed thermal slot + metallic tear bar */}
        <mesh position={[0.72, 0.14, 0.09]}>
          <boxGeometry args={[1.18, 0.11, 0.06]} />
          <meshStandardMaterial color="#050608" roughness={0.95} />
        </mesh>
        <mesh position={[0.72, 0.08, 0.12]}>
          <boxGeometry args={[1.18, 0.025, 0.03]} />
          <meshStandardMaterial color="#71717a" roughness={0.25} metalness={0.88} />
        </mesh>
      </group>

      {/* Curling 3D CV Receipt emerging from the Thermal Printer slot */}
      <CurlingReceipt3D
        basePosition={[3.24, -1.68, 0.45]}
        printerState={state.printerState}
        receiptTex={receiptTex}
        reducedMotion={state.reducedMotion}
      />
    </group>
  );
}
