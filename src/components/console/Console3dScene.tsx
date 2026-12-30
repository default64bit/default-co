"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { RoundedBox, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { KEYPAD_KEYS, type Keycap } from "@/lib/console/types";
import type { ConsoleHardwareState } from "./ConsoleShell";
import {
  capTilt,
  caseLeft,
  dialRadius,
  dialStepDegrees,
  socialChannels,
  type Rect,
} from "./hardwareLayout";
import { SocialLens } from "./SocialLens";
import { Receipt } from "./Receipt";

function useGrain(keycap = false) {
  const texture = useMemo(() => {
    const data = new Uint8Array(256 * 256 * 4);
    let seed = 1337;
    for (let i = 0; i < data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      // Coarser, high-contrast moulded plastic on the keys.
      const shade = keycap ? 108 + (seed % 124) : 188 + (seed % 54);
      data.set([shade, shade, shade, 255], i);
    }
    const map = new THREE.DataTexture(data, 256, 256);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const pitch = keycap ? 1 / 210 : 1 / 224;
    map.repeat.set(pitch, pitch);
    map.magFilter = map.minFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    return map;
  }, [keycap]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

// Separate the mould's corner radius from its much smaller bevel radius.
// ExtrudeGeometry's planar UVs are in design units, so the grain keeps its scale.
function outline(w: number, h: number, r: number) {
  const shape = new THREE.Shape();
  shape.moveTo(r, 0);
  shape.lineTo(w - r, 0);
  shape.quadraticCurveTo(w, 0, w, r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(r, h);
  shape.quadraticCurveTo(0, h, 0, h - r);
  shape.lineTo(0, r);
  shape.quadraticCurveTo(0, 0, r, 0);
  return shape;
}

type SurfaceProps = {
  rect: Rect;
  radius: number;
  z: number;
  color: string;
  grain?: THREE.Texture;
  bevel?: number;
  gloss?: number;
};

function Surface({ rect, radius, z, color, grain, bevel = 2, gloss = 0 }: SurfaceProps) {
  const [x, y, w, h] = rect;
  const geometry = useMemo(() => {
    const shape = outline(w - 2 * bevel, h - 2 * bevel, radius - bevel);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 3,
      bevelSize: bevel,
      bevelThickness: bevel * 1.4,
      bevelSegments: 4,
      curveSegments: 7,
    });
  }, [w, h, bevel, radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position={[x + bevel, -y - h + bevel, z]}>
      <meshPhysicalMaterial
        color={color}
        map={grain ?? null}
        bumpMap={grain ?? null}
        bumpScale={0.08}
        specularIntensity={0.11}
        roughness={0.73 - gloss * 0.32}
        clearcoat={gloss * 0.32}
        clearcoatRoughness={0.38}
      />
    </mesh>
  );
}

function Chassis({
  mobile,
  grain,
  extra,
}: {
  extra: number;
  mobile: boolean;
  grain: THREE.Texture;
}) {
  const shell = useTexture("/console/shell.svg");
  const map = useMemo(() => {
    const texture = shell.clone();
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.repeat.set(1 / 1214, 1 / 853);
    texture.offset.set(14 / 1214, 52 / 853);
    texture.needsUpdate = true;
    return texture;
  }, [shell]);
  useEffect(() => () => map.dispose(), [map]);
  const body = useMemo(() => {
    // The lower edge continues down around the printer, with a tangent S bend.
    const s = new THREE.Shape();
    s.moveTo(68, 801);
    s.lineTo(1118, 801);
    s.absarc(1118, 733, 68, Math.PI / 2, 0, true);
    s.lineTo(1186, 68);
    s.absarc(1118, 68, 68, 0, -Math.PI / 2, true);
    s.lineTo(778, 0);
    s.bezierCurveTo(715, 0, 746, 65, 688, 65);
    s.lineTo(68, 65);
    s.absarc(68, 133, 68, -Math.PI / 2, -Math.PI, true);
    s.lineTo(0, 733);
    s.absarc(68, 733, 68, Math.PI, Math.PI / 2, true);
    const geometry = new THREE.ExtrudeGeometry(s, {
      depth: 40,
      bevelEnabled: false,
      curveSegments: 24,
    });
    // Stretch only the straight span between the wheel and the printer step.
    // Keep the original UVs so the textured corners move with their vertices.
    const position = geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      if (x > 400) position.setX(i, x + extra);
    }
    return geometry;
  }, [extra]);
  useEffect(() => () => body.dispose(), [body]);
  if (mobile)
    return (
      <Surface
        rect={[0, 0, 334, 690]}
        radius={35}
        z={-9}
        grain={grain}
        color="#202020"
        bevel={1.5}
      />
    );
  return (
    <mesh position={[caseLeft, -801, -42]} geometry={body}>
      <meshStandardMaterial
        map={map}
        alphaTest={0.75}
        roughness={1}
        metalness={0.28}
        bumpMap={grain}
        bumpScale={0.17}
      />
    </mesh>
  );
}

function Key({
  name,
  state,
  color,
  grain,
}: {
  name: Keycap;
  state: ConsoleHardwareState;
  color: string;
  grain: THREE.Texture;
}) {
  const { layout, reducedMotion: reduced } = state;
  const rect = layout.controls[name];
  const scale = layout.scale;
  const pressed = !!state.activeKeys[name];
  const face = useRef<THREE.Group>(null);
  const pivot = useRef<THREE.Group>(null);
  const [x, y, w, h] = rect;
  const travel = 12 * scale;
  const r = 9 * scale;
  const stroke = useRef({ start: 0, from: 0, value: 0, x: 0, y: 0 });
  useLayoutEffect(() => {
    stroke.current.start = performance.now();
    stroke.current.from = stroke.current.value;
  }, [pressed]);
  useFrame(({ invalidate }, dt) => {
    if (!face.current || !pivot.current) return;
    const dest = pressed ? 1 : 0;
    const motion = stroke.current;
    // Cubic curves shared with the printed legends (.cap-face). A quick
    // plunge into the well, then a small overtravel on the return spring.
    const t = reduced ? 1 : Math.min(1, (performance.now() - motion.start) / (pressed ? 125 : 215));
    const eased = pressed
      ? t * t * (3 - 2 * t)
      : t ** 3 + 3 * (1 - t) * t * (0.86 * (1 - t) + 1.16 * t);
    motion.value = motion.from + (dest - motion.from) * eased;
    const inset = 0.026 * motion.value;
    // The orthographic camera sees the exposed skirt collapse in Y as
    // the face retreats along Z. Keep the socket and hit target fixed.
    face.current.scale.set(1 - 2 * inset, 1 - 2 * inset, 1);
    face.current.position.set(
      w * inset,
      -travel * motion.value - (h - travel) * inset,
      -9 * motion.value,
    );

    // Rock around the face centre. The front view needs a small visible
    // roll as well as Z travel to show which edge is under the finger.
    const point = state.keyContact.get();
    const free =
      !reduced && (name !== "download" || (state.power === "on" && state.printerState === "ready"));
    // The bottom of the socket limits the tilt on a full press.
    const lean = pressed ? 0.18 : 1;
    const target =
      free && point?.key === name ? capTilt(rect, scale, point.x, point.y) : { x: 0, y: 0 };
    const follow = (value: number, to: number) =>
      reduced || Math.abs(to - value) < 0.001
        ? to
        : THREE.MathUtils.damp(value, to, pressed ? 42 : 24, Math.min(dt, 0.04));
    motion.x = follow(motion.x, target.x * lean);
    motion.y = follow(motion.y, target.y * lean);
    pivot.current.rotation.set(motion.y * 0.065, motion.x * 0.065, -motion.x * 0.018, "ZYX");
    pivot.current.position.set(
      w / 2 + 1.25 * scale * motion.x,
      -(h - travel) / 2 - 1.5 * scale * motion.y,
      30,
    );
    if (
      (t < 1 && motion.from !== dest) ||
      motion.x !== target.x * lean ||
      motion.y !== target.y * lean
    )
      invalidate();
  });
  return (
    <group position={[x, -y, 0]}>
      <Surface
        rect={[0, travel, w, h - travel]}
        z={19}
        radius={r}
        color="#191b1c"
        bevel={2 * scale}
      />
      <group ref={face}>
        <group ref={pivot}>
          <Surface
            rect={[-w / 2, -(h - travel) / 2, w, h - travel]}
            z={0}
            radius={r}
            color={color}
            gloss={0.07}
            grain={grain}
            bevel={1.35 * scale}
          />
        </group>
      </group>
    </group>
  );
}

function ModuleFrame({ rect, grain, scale }: { rect: Rect; grain: THREE.Texture; scale: number }) {
  const [x, y, w, h] = rect;
  return (
    <>
      <Surface
        rect={[x, y + 6 * scale, w, h]}
        z={0}
        radius={31 * scale}
        bevel={3 * scale}
        color="#101011"
      />
      <Surface
        rect={rect}
        z={6}
        radius={31 * scale}
        grain={grain}
        color="#242426"
        bevel={2 * scale}
      />
      <Surface
        rect={[x + 17 * scale, y + 17 * scale, w - 34 * scale, h - 40 * scale]}
        z={13}
        radius={19 * scale}
        color="#040404"
        bevel={0.8}
      />
    </>
  );
}

function PowerSwitch({ state, grain }: { state: ConsoleHardwareState; grain: THREE.Texture }) {
  const { isMobileLayout: mobile, safetyCoverOpen: open, reducedMotion, power } = state;
  const [x, y, w, h] = state.layout.controls.rocker;
  const hinge = useRef<THREE.Group>(null);
  const paddle = useRef<THREE.Group>(null);
  const beacon = useRef<THREE.Group>(null);
  const on = power === "on" || power === "booting";
  useFrame(({ invalidate }, dt) => {
    if (!hinge.current || !paddle.current || !beacon.current) return;
    dt = Math.min(dt, 0.032);
    const angle = open ? -2.22 : 0;
    const tilt = on ? -0.36 : 0.36;
    const cover = hinge.current.rotation;
    const flip = paddle.current.rotation;
    cover.x = reducedMotion ? angle : THREE.MathUtils.damp(cover.x, angle, 13, dt);
    flip.x = reducedMotion ? tilt : THREE.MathUtils.damp(flip.x, tilt, 24, dt);
    if (open && !reducedMotion) beacon.current.rotation.z += Math.min(dt, 0.05) * 5.2;
    if (
      Math.abs(cover.x - angle) > 0.001 ||
      Math.abs(flip.x - tilt) > 0.001 ||
      (open && !reducedMotion)
    )
      invalidate();
  });
  return (
    <group position={[x + w / 2, -y - h / 2, 0]}>
      <group rotation-z={mobile ? Math.PI / 2 : 0} scale={mobile ? 0.53 : 1}>
        <Surface rect={[-25.5, -60, 51, 120]} z={3} radius={7} grain={grain} color="#202122" />
        <Surface rect={[-17, -36.5, 34, 73]} z={10} radius={5} color="#050506" />
        <group ref={paddle} position={[0, 0, 26]}>
          <RoundedBox args={[30, 68, 12]} radius={4}>
            <meshPhysicalMaterial color="#d90709" clearcoat={0.85} roughness={0.34} />
          </RoundedBox>
          <RoundedBox args={[29, 17, 20]} position={[0, 0, 11]} radius={3}>
            <meshPhysicalMaterial color="#ff3830" roughness={0.27} clearcoat={1} />
          </RoundedBox>
          <RoundedBox args={[26, 1.3, 1]} radius={0.45} position={[0, 6.6, 21]}>
            <meshBasicMaterial color="#ff8f7e" />
          </RoundedBox>
        </group>
      </group>
      <group ref={hinge} position={[0, h * 0.53, 51]}>
        <mesh rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[1.6, 1.6, w * 0.88, 16]} />
          <meshStandardMaterial color="#77777b" metalness={0.52} roughness={0.28} />
        </mesh>
        <RoundedBox args={[w * 1.14, h * 1.09, 5]} radius={2} position={[0, -h * 0.54, 3]}>
          <meshPhysicalMaterial
            color="#e2efff"
            transparent
            opacity={0.087}
            roughness={0.09}
            clearcoat={1}
            depthWrite={false}
          />
        </RoundedBox>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * w * 0.555, -h * 0.54, 4]}>
            <boxGeometry args={[1.3, h * 1.04, 3]} />
            <meshBasicMaterial color="#cde3ff" transparent opacity={0.27} />
          </mesh>
        ))}
      </group>
      <group ref={beacon} visible={open} position={[0, h * 0.68, 32]}>
        <pointLight color="#ff1420" intensity={95000} distance={480} position={[65, 0, 36]} />
        <pointLight color="#ff2020" intensity={36000} distance={330} position={[-48, 0, 26]} />
      </group>
    </group>
  );
}

// A continuous knurled barrel with rolled shoulders, viewed edge-on.
function createDialGeometry() {
  const flutes = 72;
  const segments = flutes * 5;
  const vertices: number[] = [];
  const triangles: number[] = [];
  // Axial position, inset from the outside radius, flute depth.
  const profile = [
    [-15, 4, 0],
    [-14.7, 2.4, 0],
    [-13.8, 1.1, 0],
    [-12.5, 0.25, 0.05],
    [-11, 0, 0.44],
    [11, 0, 0.44],
    [12.5, 0.25, 0.05],
    [13.8, 1.1, 0],
    [14.7, 2.4, 0],
    [15, 4, 0],
    [15, 5, 0],
  ];
  for (const [row, [z, inset, groove]] of profile.entries()) {
    for (let i = 0; i < segments; i++) {
      const angle = (2 * Math.PI * i) / segments;
      const r = dialRadius - inset - groove * (0.5 + 0.5 * Math.cos(angle * flutes));
      vertices.push(r * Math.cos(angle), r * Math.sin(angle), z);
      if (row === 0) continue;
      const a = (row - 1) * segments + i;
      const b = (row - 1) * segments + ((i + 1) % segments);
      triangles.push(a, b, a + segments, b, b + segments, a + segments);
    }
  }
  const center = vertices.length / 3;
  vertices.push(0, 0, 15);
  for (let i = 0; i < segments; i++) {
    const start = center - segments;
    triangles.push(center, start + i, start + ((i + 1) % segments));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}

function Wheel({ state, grain }: { state: ConsoleHardwareState; grain: THREE.Texture }) {
  const { textSize, reducedMotion, layout } = state;
  const [x, y] = layout.dialMount;
  const span =
    (state.isMobileLayout ? layout.controls.wheel[2] : layout.controls.wheel[3]) / layout.dialScale;
  const spindle = useRef<THREE.Group>(null);
  const geometry = useMemo(() => createDialGeometry(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const angle = THREE.MathUtils.degToRad((textSize - 1) * dialStepDegrees);
  const turn = useRef({ from: angle, start: 0, first: true });
  useLayoutEffect(() => {
    if (!spindle.current) return;
    const motion = turn.current;
    if (motion.first || reducedMotion) spindle.current.rotation.z = angle;
    motion.first = false;
    motion.from = spindle.current.rotation.z;
    motion.start = performance.now();
  }, [angle, reducedMotion]);
  useFrame(({ invalidate }) => {
    if (!spindle.current || spindle.current.rotation.z === angle) return;
    const { start, from } = turn.current;
    const duration = Math.abs(angle - from) > Math.PI / 3 ? 420 : 300;
    const t = Math.min(1, (performance.now() - start) / duration);
    spindle.current.rotation.z = THREE.MathUtils.lerp(from, angle, t * t * (3 - 2 * t));
    if (t < 1) invalidate();
  });

  // Local x=0 is the side wall. The bracket extends under the shell,
  // while the axle stays normal to the wall in both mounting orientations.
  return (
    <group
      position={[x, -y, 0]}
      rotation-z={state.isMobileLayout ? -Math.PI / 2 : 0}
      scale={layout.dialScale}
    >
      <Surface
        rect={[-26, -span / 2, 34, span]}
        z={-16}
        radius={8}
        color="#29292a"
        grain={grain}
        bevel={1.5}
      />
      <Surface
        rect={[-3.5, -span / 2 + 3, 5, span - 6]}
        z={-14}
        radius={1.6}
        color="#09090a"
        bevel={0.5}
      />
      <Surface rect={[-26, -47, 28, 94]} z={-12} radius={6} bevel={1} color="#060607" />
      <group position={[0, 0, -7]} rotation-y={-Math.PI / 2}>
        <mesh rotation-x={Math.PI / 2} position={[0, 0, 6]}>
          <cylinderGeometry args={[44, 44, 10, 96]} />
          <meshStandardMaterial color="#19191a" metalness={0.32} roughness={0.72} />
        </mesh>
        <group ref={spindle} position={[0, 0, 26]}>
          <mesh geometry={geometry}>
            <meshStandardMaterial color="#efeadd" roughness={0.63} />
          </mesh>
          <group position={[dialRadius, 0, -8]} rotation-y={Math.PI / 2}>
            <RoundedBox args={[11, 3.6, 3.4]} position={[0, 0, -1]} radius={1.65} smoothness={2}>
              <meshStandardMaterial color="#363530" roughness={0.7} />
            </RoundedBox>
            <mesh position={[-3.5, 0, 0.7]} scale={[1, 1, 0.18]}>
              <sphereGeometry args={[1.65, 20, 12]} />
              <meshStandardMaterial color="#b71920" roughness={0.45} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

// Keep the incoming module on the same short slide as its printed legends.
function Module({ state, children }: { state: ConsoleHardwareState; children: ReactNode }) {
  const carrier = useRef<THREE.Group>(null);
  const started = useRef(0);
  useLayoutEffect(() => {
    started.current = performance.now();
  }, [state.showPrinter]);
  useFrame(({ invalidate }) => {
    if (!carrier.current) return;
    const t =
      state.reducedMotion || !state.isMobileLayout
        ? 1
        : Math.min(1, (performance.now() - started.current) / 230);
    carrier.current.position.x = (state.showPrinter ? 15 : -15) * (1 - t) ** 3;
    if (t < 1) invalidate();
  });
  return <group ref={carrier}>{children}</group>;
}

export function Console3dScene({
  state,
  onReady,
}: {
  state: ConsoleHardwareState;
  onReady: (ready: boolean) => void;
}) {
  const mobile = state.isMobileLayout;
  const layout = state.layout;
  const grain = useGrain();
  const capGrain = useGrain(true);
  const invalidate = useThree((s) => s.invalidate);
  // A state change such as a wheel step or receipt release may only change
  // a frame callback, so explicitly request its first frame on a resting GPU.
  useLayoutEffect(() => {
    invalidate();
  }, [state, invalidate]);
  useLayoutEffect(
    () => state.keyContact.on("change", () => invalidate()),
    [state.keyContact, invalidate],
  );
  useFrame(({ camera, size }) => {
    const zoom = size.width / layout.width;
    if (camera.zoom !== zoom) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
  });
  useEffect(() => {
    onReady(true);
    return () => onReady(false);
  }, [onReady]);
  const [sx, sy, sw, sh] = layout.slot;
  return (
    <>
      <Chassis extra={layout.extra} mobile={mobile} grain={grain} />
      <Wheel state={state} grain={grain} />
      <PowerSwitch state={state} grain={grain} />
      {(!mobile || !state.showPrinter) && (
        <Module state={state}>
          <ModuleFrame rect={layout.panel} scale={layout.scale} grain={grain} />
          {KEYPAD_KEYS.map((key) => (
            <Key
              key={key}
              name={key}
              state={state}
              grain={capGrain}
              color={
                key === "Enter"
                  ? "#638b7d"
                  : key === "Esc" || key === "Clear"
                    ? "#343638"
                    : "#454a4e"
              }
            />
          ))}
        </Module>
      )}
      {socialChannels.map((channel) => {
        const rect = layout.controls[channel];
        return (
          <group key={channel}>
            <Surface rect={rect} z={4} radius={rect[2] * 0.21} color="#0b0b0c" bevel={1.5} />
            <SocialLens channel={channel} state={state} grain={capGrain} />
          </group>
        );
      })}
      {(!mobile || state.showPrinter) && (
        <Module state={state}>
          <ModuleFrame rect={layout.printer} scale={layout.scale} grain={grain} />
          <Key name="download" state={state} grain={capGrain} color="#638b7d" />
          <Surface rect={layout.slot} z={20} radius={12 * layout.scale} color="#212122" bevel={2} />
          <Surface
            rect={[sx + sw * 0.045, sy + sh * 0.12, sw * 0.91, sh * 0.45]}
            z={26}
            radius={6}
            color="#050507"
          />
          <Surface
            rect={[sx + sw * 0.06, sy + sh * 0.17, sw * 0.88, sh * 0.19]}
            z={32}
            radius={4}
            color="#101012"
          />
          <Receipt state={state} />
        </Module>
      )}
    </>
  );
}
