"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, RoundedBox, Text } from "@react-three/drei";
import * as THREE from "three";
import { CrtGlassOverlay } from "./CrtGlassOverlay";
import { CrtTerminalContent } from "./CrtTerminalContent";
import type { ConsolePrototypeState, KeypadKey } from "./useConsolePrototypeState";

interface Console3dAssemblyProps {
  state: ConsolePrototypeState;
  embedCrtHtml: boolean; // true in Variant B (perspective 3D Html), false in Variant C (native DOM overlay)
  enablePointerParallax: boolean;
}

/**
 * Generates a procedural bead-blasted matte graphite bump/roughness CanvasTexture
 * matching the dark textured hardware clips (no external asset files required).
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
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 112 + Math.floor(Math.random() * 44);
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
 * Live 2D CanvasTexture for the 3D Signal Monitor mesh so it glows directly in PBR space.
 */
function useSignalMonitorTexture(state: ConsolePrototypeState) {
  const modeRef = useRef(state.signalMode);
  useEffect(() => {
    modeRef.current = state.signalMode;
  }, [state.signalMode]);

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 224;
    c.height = 104;
    const t = new THREE.CanvasTexture(c);
    t.minFilter = THREE.NearestFilter;
    t.magFilter = THREE.NearestFilter;
    return { canvas: c, texture: t };
  }, []);

  useFrame(({ clock }) => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const t = clock.getElapsedTime();
    const curMode = modeRef.current;
    const w = canvas.width;
    const h = canvas.height;
    const cols = 28;
    const rows = 13;
    const cellW = w / cols;
    const cellH = h / rows;
    const midY = (rows - 1) / 2;

    ctx.fillStyle = "#060708";
    ctx.fillRect(0, 0, w, h);

    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        let intensity = 0;
        let rgb = "255, 42, 68";

        if (curMode === "off") {
          intensity = 0;
        } else if (curMode === "booting") {
          const isCorner = (x < 4 || x >= cols - 4) && (y < 3 || y >= rows - 3);
          const scanX = ((t * 26) % (cols + 8)) - 4;
          const wave = Math.exp(-Math.pow((x - scanX) * 0.45, 2));
          intensity = isCorner ? 0.95 : wave * 0.72;
          rgb = "235, 245, 255";
        } else if (curMode === "printing") {
          const barLen = Math.floor(((t * 14) % (cols - 6)) + 3);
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
          const freq = curMode === "typing" ? 8.5 : 3.4;
          const amp =
            env *
            boost *
            (0.45 + 0.35 * Math.sin(x * 1.15 + t * freq) + 0.22 * Math.cos(x * 2.1 - t * freq * 1.3)) *
            5.4;
          const dist = Math.abs(y - midY);
          if (dist <= Math.max(0.45, amp)) {
            intensity = Math.max(0.28, 1 - dist / (amp + 1.2));
          }
        }

        ctx.fillStyle = "rgba(255,255,255,0.035)";
        ctx.fillRect(x * cellW + 1.6, y * cellH + 1.8, cellW - 3.2, cellH - 3.6);
        if (intensity > 0.04) {
          ctx.fillStyle = `rgba(${rgb}, ${Math.min(1, intensity)})`;
          ctx.fillRect(x * cellW + 1.6, y * cellH + 1.8, cellW - 3.2, cellH - 3.6);
        }
      }
    }

    texture.needsUpdate = true;
  });

  return texture;
}

/**
 * Receipt paper texture for the 3D Thermal Printer CV Receipt mesh.
 */
function useReceiptTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 320;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#ece9e1";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = "#18181b";
      ctx.textAlign = "center";
      ctx.font = "bold 28px monospace";
      ctx.fillText("/Default", 128, 56);
      ctx.font = "bold 17px monospace";
      ctx.fillText("KASRA KESHVARDOOST", 128, 102);
      ctx.fillStyle = "#52525b";
      ctx.font = "14px monospace";
      ctx.fillText("Software Engineer", 128, 130);
      ctx.strokeStyle = "#a1a1aa";
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(24, 165);
      ctx.lineTo(232, 165);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#27272a";
      ctx.font = "bold 14px monospace";
      ctx.fillText("CURRICULUM VITAE", 128, 202);
      ctx.font = "900 32px monospace";
      ctx.fillText("CV |||||||||", 128, 260);
    }
    return new THREE.CanvasTexture(c);
  }, []);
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
  accent?: "default" | "enter";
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

  const baseColor = accent === "enter" ? "#4e7060" : "#272a2f";
  const emissive = accent === "enter" ? "#1e3a2d" : "#12151a";

  return (
    <group
      ref={groupRef}
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onPress();
      }}
      onPointerOver={() => {
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "auto";
      }}
    >
      <RoundedBox args={size} radius={0.07} smoothness={4} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={baseColor}
          roughness={0.28}
          metalness={0.08}
          clearcoat={0.85}
          clearcoatRoughness={0.18}
          emissive={emissive}
          emissiveIntensity={pressed ? 1.5 : powered ? 0.5 : 0.05}
        />
      </RoundedBox>
      <Text
        position={[0, 0, size[2] / 2 + 0.012]}
        fontSize={label.length > 3 ? 0.13 : 0.17}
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
 * Shared Procedural 3D Console Assembly (Chassis, CRT bezel, Signal Monitor,
 * Power Switch + Hinged Glass Safety Cover + Real Rotating Red Alert Beacon Light,
 * 7-key Navigation Keypad, Social Deck, Text-Size Wheel, and 3D Thermal Printer CV Receipt).
 */
export function Console3dAssembly({
  state,
  embedCrtHtml,
  enablePointerParallax,
}: Console3dAssemblyProps) {
  const chassisRef = useRef<THREE.Group>(null);
  const coverHingeRef = useRef<THREE.Group>(null);
  const rockerRef = useRef<THREE.Group>(null);
  const beaconSpinRef = useRef<THREE.Group>(null);
  const receiptRef = useRef<THREE.Mesh>(null);
  const wheelRef = useRef<THREE.Mesh>(null);

  // Spring physics for whole-Console Chassis Recoil
  const recoilCur = useRef({ rx: 0, ry: 0, tz: 0, vx: 0, vy: 0, vz: 0 });
  const lastRecoilSeq = useRef(0);

  const grainTex = useMicroGrainTexture();
  const signalTex = useSignalMonitorTexture(state);
  const receiptTex = useReceiptTexture();

  const isOn = state.power !== "off";

  useFrame(({ pointer, clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);

    // Inject impulse when recoil seq advances
    if (state.recoil.seq !== lastRecoilSeq.current) {
      lastRecoilSeq.current = state.recoil.seq;
      recoilCur.current.vx += THREE.MathUtils.degToRad(state.recoil.rx) * 18;
      recoilCur.current.vy += THREE.MathUtils.degToRad(state.recoil.ry) * 18;
      recoilCur.current.vz += (state.recoil.tz / 100) * 14;
    }

    // Damped spring integration back to rest (or subtle mouse parallax in Variant B)
    const targetRx = enablePointerParallax ? -pointer.y * 0.11 : 0;
    const targetRy = enablePointerParallax ? pointer.x * 0.14 : 0;

    const k = 150;
    const damping = 14;
    const s = recoilCur.current;
    s.vx += ((targetRx - s.rx) * k - s.vx * damping) * dt;
    s.vy += ((targetRy - s.ry) * k - s.vy * damping) * dt;
    s.vz += ((0 - s.tz) * k - s.vz * damping) * dt;
    s.rx += s.vx * dt;
    s.ry += s.vy * dt;
    s.tz += s.vz * dt;

    if (chassisRef.current) {
      chassisRef.current.rotation.x = s.rx;
      chassisRef.current.rotation.y = s.ry;
      chassisRef.current.position.z = s.tz;
    }

    // Safety Cover hinge animation (opens upward ~118 deg)
    if (coverHingeRef.current) {
      const targetAngle = state.safetyCoverOpen ? -2.08 : 0;
      coverHingeRef.current.rotation.x = THREE.MathUtils.lerp(
        coverHingeRef.current.rotation.x,
        targetAngle,
        Math.min(1, dt * 11),
      );
    }

    // Red 3D Power Switch rocker tilt
    if (rockerRef.current) {
      const targetTilt = isOn ? -0.32 : 0.32;
      rockerRef.current.rotation.x = THREE.MathUtils.lerp(
        rockerRef.current.rotation.x,
        targetTilt,
        Math.min(1, dt * 18),
      );
    }

    // Cycling fire-alarm red Alert Beacon rotation
    if (beaconSpinRef.current) {
      beaconSpinRef.current.rotation.z = clock.getElapsedTime() * 5.2;
    }

    // Text-Size Wheel rotation
    if (wheelRef.current) {
      const targetWheelX = (state.textSize - 1) * 0.55;
      wheelRef.current.rotation.x = THREE.MathUtils.lerp(
        wheelRef.current.rotation.x,
        targetWheelX,
        Math.min(1, dt * 14),
      );
    }

    // 3D Thermal Printer CV Receipt feed & gravity drop
    if (receiptRef.current) {
      const targetY =
        state.printerState === "ready"
          ? -1.62
          : state.printerState === "printing"
            ? -2.02
            : state.printerState === "printed"
              ? -2.18
              : -3.25;
      const targetRotX =
        state.printerState === "dropping" ? 0.55 : state.printerState === "ready" ? 0.05 : 0.16;
      const targetRotZ = state.printerState === "dropping" ? -0.18 : 0;
      const speed = state.printerState === "printing" ? 3.2 : state.printerState === "dropping" ? 4.8 : 9;
      receiptRef.current.position.y = THREE.MathUtils.lerp(
        receiptRef.current.position.y,
        targetY,
        Math.min(1, dt * speed),
      );
      receiptRef.current.rotation.x = THREE.MathUtils.lerp(
        receiptRef.current.rotation.x,
        targetRotX,
        Math.min(1, dt * 8),
      );
      receiptRef.current.rotation.z = THREE.MathUtils.lerp(
        receiptRef.current.rotation.z,
        targetRotZ,
        Math.min(1, dt * 8),
      );
    }
  });

  const alertPulse = state.alertBeaconActive ? 1 : 0;

  return (
    <group ref={chassisRef}>
      {/* Main Matte Micro-Grain Industrial Console Body */}
      <RoundedBox args={[8.4, 5.0, 0.72]} radius={0.38} smoothness={6} castShadow receiveShadow>
        <meshStandardMaterial
          color="#1f2124"
          roughness={0.82}
          metalness={0.16}
          bumpMap={grainTex}
          bumpScale={0.018}
        />
      </RoundedBox>

      {/* Subtle corner industrial fasteners */}
      {[
        [-3.9, 2.2],
        [3.9, 2.2],
        [-3.9, -2.2],
        [3.9, -2.2],
      ].map(([sx, sy], i) => (
        <mesh key={i} position={[sx, sy, 0.365]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.065, 0.065, 0.03, 16]} />
          <meshStandardMaterial color="#2f3237" roughness={0.35} metalness={0.75} />
        </mesh>
      ))}

      {/* Left-edge 3D Knurled Text-Size Wheel (A+ / A-) */}
      <group
        position={[-4.26, 0.85, 0.04]}
        onClick={(e) => {
          e.stopPropagation();
          state.cycleTextSize(state.textSize === 2 ? -1 : 1);
        }}
        onPointerOver={() => {
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        <RoundedBox args={[0.24, 1.05, 0.42]} radius={0.06} smoothness={3}>
          <meshStandardMaterial color="#151719" roughness={0.8} metalness={0.2} />
        </RoundedBox>
        <mesh ref={wheelRef} position={[-0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.14, 0.14, 0.68, 18]} />
          <meshStandardMaterial color="#d4d4d8" roughness={0.32} metalness={0.62} />
        </mesh>
      </group>

      {/* LEFT: Recessed CRT Screen Bezel */}
      <group position={[-1.42, 0, 0.25]}>
        <RoundedBox args={[4.85, 4.2, 0.3]} radius={0.24} smoothness={5} receiveShadow>
          <meshStandardMaterial color="#0e0f11" roughness={0.5} metalness={0.2} />
        </RoundedBox>
        {/* Recessed black glass backing */}
        <mesh position={[0, 0, 0.155]}>
          <planeGeometry args={[4.45, 3.82]} />
          <meshPhysicalMaterial
            color="#070809"
            roughness={0.14}
            metalness={0.05}
            clearcoat={1}
            clearcoatRoughness={0.08}
          />
        </mesh>

        {/* Variant B: Interactive DOM CRT mounted directly onto the 3D screen plane */}
        {embedCrtHtml && (
          <Html
            transform
            position={[0, 0, 0.17]}
            distanceFactor={4.4}
            style={{
              width: "412px",
              height: "354px",
              borderRadius: "14px",
              overflow: "hidden",
            }}
          >
            <div className="relative h-full w-full">
              <CrtTerminalContent state={state} compact />
              <CrtGlassOverlay power={state.power} alertActive={state.alertBeaconActive} />
            </div>
          </Html>
        )}
      </group>

      {/* TOP RIGHT: Signal Monitor (live glowing CanvasTexture behind glossy glass) */}
      <group position={[2.12, 1.56, 0.33]}>
        <RoundedBox args={[1.95, 1.0, 0.14]} radius={0.12} smoothness={4}>
          <meshStandardMaterial color="#0b0c0e" roughness={0.45} metalness={0.25} />
        </RoundedBox>
        <mesh position={[0, 0, 0.075]}>
          <planeGeometry args={[1.76, 0.82]} />
          <meshBasicMaterial map={signalTex} toneMapped={false} />
        </mesh>
        {/* Subtle physical clearcoat glass pane over the pixel LED matrix */}
        <mesh position={[0, 0, 0.086]}>
          <planeGeometry args={[1.78, 0.84]} />
          <meshPhysicalMaterial
            color="#ffffff"
            transparent
            opacity={0.08}
            roughness={0.08}
            clearcoat={1}
          />
        </mesh>
      </group>

      {/* TOP FAR-RIGHT: Power Switch + Hinged Translucent Glass Safety Cover + REAL Rotating Red Alert Beacon */}
      <group position={[3.55, 1.56, 0.34]}>
        {/* Recessed switch housing */}
        <RoundedBox args={[0.82, 1.0, 0.12]} radius={0.1} smoothness={4}>
          <meshStandardMaterial color="#121416" roughness={0.75} metalness={0.2} />
        </RoundedBox>

        {/* Green POWER LED */}
        <mesh position={[-0.24, 0.35, 0.07]}>
          <sphereGeometry args={[0.045, 14, 14]} />
          <meshStandardMaterial
            color={isOn ? "#34d399" : "#27272a"}
            emissive={isOn ? "#34d399" : "#000000"}
            emissiveIntensity={isOn ? 2.4 : 0}
          />
        </mesh>

        {/* Cycling Fire-Alarm Red Alert Beacon Dome + REAL Rotating 3D Light */}
        <group position={[0.22, 0.35, 0.1]}>
          <mesh>
            <cylinderGeometry args={[0.1, 0.12, 0.12, 18]} />
            <meshPhysicalMaterial
              color="#7f1d1d"
              emissive="#ff1e2d"
              emissiveIntensity={alertPulse ? 3.5 : 0.15}
              roughness={0.18}
              transmission={0.45}
              clearcoat={1}
            />
          </mesh>

          {/* Rotating red point/spot light sweeping across the matte chassis */}
          {state.alertBeaconActive && (
            <group ref={beaconSpinRef}>
              <pointLight
                position={[0.65, 0, 0.65]}
                color="#ff1a2c"
                intensity={14}
                distance={9.5}
                decay={1.6}
              />
              <pointLight
                position={[-0.65, 0, 0.5]}
                color="#ff2e42"
                intensity={8}
                distance={7.5}
                decay={1.7}
              />
            </group>
          )}
        </group>

        {/* Red 3D Power Switch Rocker */}
        <group
          ref={rockerRef}
          position={[0, -0.08, 0.12]}
          onClick={(e) => {
            e.stopPropagation();
            state.togglePowerSwitch();
          }}
          onPointerOver={() => {
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            document.body.style.cursor = "auto";
          }}
        >
          <RoundedBox args={[0.38, 0.58, 0.18]} radius={0.04} smoothness={3} castShadow>
            <meshPhysicalMaterial
              color="#dc2626"
              roughness={0.3}
              clearcoat={0.7}
              emissive="#7f1d1d"
              emissiveIntensity={isOn ? 0.55 : 0.15}
            />
          </RoundedBox>
        </group>

        {/* Hinged Transparent Glass Safety Cover (pivots from top edge) */}
        <group position={[0, 0.24, 0.24]} ref={coverHingeRef}>
          <mesh
            position={[0, -0.32, 0.04]}
            onClick={(e) => {
              e.stopPropagation();
              state.toggleSafetyCover();
            }}
            onPointerOver={() => {
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              document.body.style.cursor = "auto";
            }}
          >
            <boxGeometry args={[0.58, 0.72, 0.06]} />
            <meshPhysicalMaterial
              color={state.safetyCoverOpen ? "#fecaca" : "#e2e8f0"}
              transparent
              opacity={0.34}
              roughness={0.08}
              metalness={0.05}
              clearcoat={1}
              clearcoatRoughness={0.05}
              ior={1.48}
            />
          </mesh>
        </group>
      </group>

      {/* MIDDLE RIGHT: 7-Key Navigation Keypad */}
      <group position={[2.56, 0.22, 0.34]}>
        <RoundedBox args={[2.86, 1.38, 0.1]} radius={0.14} smoothness={4}>
          <meshStandardMaterial color="#121417" roughness={0.85} metalness={0.15} />
        </RoundedBox>
        <KeyCap3D
          position={[-1.02, 0.31, 0.12]}
          size={[0.62, 0.54, 0.16]}
          label="Esc"
          pressed={Boolean(state.activeKeys.Esc)}
          powered={isOn}
          onPress={() => state.pressKeypad("Esc", 0.25, -0.05)}
        />
        <KeyCap3D
          position={[-0.34, 0.31, 0.12]}
          size={[0.62, 0.54, 0.16]}
          label="↑"
          pressed={Boolean(state.activeKeys.Up)}
          powered={isOn}
          onPress={() => state.pressKeypad("Up", 0.45, -0.05)}
        />
        <KeyCap3D
          position={[0.34, 0.31, 0.12]}
          size={[0.62, 0.54, 0.16]}
          label="Clr"
          pressed={Boolean(state.activeKeys.Clear)}
          powered={isOn}
          onPress={() => state.pressKeypad("Clear", 0.65, -0.05)}
        />
        <KeyCap3D
          position={[-1.02, -0.31, 0.12]}
          size={[0.62, 0.54, 0.16]}
          label="←"
          pressed={Boolean(state.activeKeys.Left)}
          powered={isOn}
          onPress={() => state.pressKeypad("Left", 0.25, 0.25)}
        />
        <KeyCap3D
          position={[-0.34, -0.31, 0.12]}
          size={[0.62, 0.54, 0.16]}
          label="↓"
          pressed={Boolean(state.activeKeys.Down)}
          powered={isOn}
          onPress={() => state.pressKeypad("Down", 0.45, 0.25)}
        />
        <KeyCap3D
          position={[0.34, -0.31, 0.12]}
          size={[0.62, 0.54, 0.16]}
          label="→"
          pressed={Boolean(state.activeKeys.Right)}
          powered={isOn}
          onPress={() => state.pressKeypad("Right", 0.65, 0.25)}
        />
        <KeyCap3D
          position={[1.04, 0, 0.13]}
          size={[0.62, 1.16, 0.18]}
          label="Enter"
          accent="enter"
          pressed={Boolean(state.activeKeys.Enter)}
          powered={isOn}
          onPress={() => state.pressKeypad("Enter", 0.85, 0.1)}
        />
      </group>

      {/* LOWER RIGHT: 3 Stream-Deck Style Social Deck Keys */}
      <group position={[2.56, -0.84, 0.36]}>
        {(
          [
            { label: "GH", x: -0.94, nx: 0.25 },
            { label: "in", x: 0, nx: 0.55 },
            { label: "@", x: 0.94, nx: 0.85 },
          ] as const
        ).map((k) => (
          <KeyCap3D
            key={k.label}
            position={[k.x, 0, 0.08]}
            size={[0.8, 0.52, 0.16]}
            label={k.label}
            pressed={false}
            powered={isOn}
            onPress={() => state.triggerRecoil(k.nx, 0.55, 1.0)}
          />
        ))}
      </group>

      {/* BOTTOM RIGHT: Thermal Printer + 3D Sliding & Dropping CV Receipt */}
      <group position={[2.56, -1.78, 0.34]}>
        <RoundedBox args={[2.86, 0.92, 0.12]} radius={0.14} smoothness={4}>
          <meshStandardMaterial color="#121417" roughness={0.85} metalness={0.15} />
        </RoundedBox>
        <KeyCap3D
          position={[-0.7, 0.06, 0.12]}
          size={[1.28, 0.48, 0.15]}
          label="Download PDF"
          accent="enter"
          pressed={state.printerState === "printing"}
          powered={isOn}
          onPress={state.triggerPrinter}
        />
        {/* Printer status LED */}
        <mesh position={[-1.08, -0.3, 0.08]}>
          <sphereGeometry args={[0.04, 12, 12]} />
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
            emissiveIntensity={2.2}
          />
        </mesh>
        {/* Thermal slot */}
        <mesh position={[0.72, 0.12, 0.08]}>
          <boxGeometry args={[1.15, 0.1, 0.06]} />
          <meshStandardMaterial color="#050506" roughness={0.95} />
        </mesh>
      </group>

      {/* 3D CV Receipt mesh feeding out of the thermal slot */}
      <mesh
        ref={receiptRef}
        position={[3.28, -1.62, 0.44]}
        castShadow
        visible={state.printerState !== "dropping" || true}
      >
        <planeGeometry args={[0.96, 1.15]} />
        <meshStandardMaterial
          map={receiptTex}
          roughness={0.9}
          side={THREE.DoubleSide}
          transparent
          opacity={state.printerState === "dropping" ? 0.35 : 1}
        />
      </mesh>
    </group>
  );
}
