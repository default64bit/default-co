"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { ConsoleHardwareState } from "./ConsoleShell";
import { alertBeaconPhase, beaconDeployment } from "./alertBeacon";
import {
  createBeaconDomeGeometry,
  createBeaconDomeMaterial,
  createBeaconHaloMaterial,
  createBlackMetalMaterial,
  createChromeEnvMap,
  createGlassHoodGeometry,
  createSafetyCoverGlassMaterial,
  createToggleBatGeometry,
  createToggleCollarGeometry,
} from "./powerShaders";

function plateOutline(w: number, h: number, r: number) {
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

const SCREW_POSITIONS: ReadonlyArray<readonly [number, number]> = [
  [-17.2, 50.5],
  [17.2, 50.5],
  [-17.2, -50.5],
  [17.2, -50.5],
];

export function PowerAssembly({
  state,
  grain,
}: {
  state: ConsoleHardwareState;
  grain: THREE.Texture;
}) {
  const { isMobileLayout: mobile, safetyCoverOpen: open, reducedMotion, power } = state;
  const [x, y, w, h] = state.layout.controls.rocker;
  const on = power === "on" || power === "booting";

  const hingeRef = useRef<THREE.Group>(null);
  const leverRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const bulbLiftRef = useRef<THREE.Group>(null);
  const bulbCenterRef = useRef<THREE.Object3D>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  const openAngle = mobile ? -1.82 : -1.72;
  const targetTilt = on ? 0.88 : -0.88;
  const animRef = useRef({
    coverAngle: open ? openAngle : 0,
    leverTilt: targetTilt,
    deploy: open ? 1 : 0,
    bulbWorld: new THREE.Vector3(),
  });

  // Procedural studio reflection map shared by screws, hinge, and bulb collar.
  const chromeEnv = useMemo(() => createChromeEnvMap(), []);
  useEffect(() => () => chromeEnv.dispose(), [chromeEnv]);

  // Switch mounting plate + stepped circular collar + black bat-handle lever geometries.
  const plateGeo = useMemo(() => {
    const bevel = 1.8;
    const shape = plateOutline(51 - 2 * bevel, 120 - 2 * bevel, 7.5 - bevel);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 3.6,
      bevelSize: bevel,
      bevelThickness: bevel * 1.35,
      bevelSegments: 4,
      curveSegments: 8,
    });
  }, []);
  const innerPlateGeo = useMemo(() => {
    const bevel = 0.8;
    const shape = plateOutline(44 - 2 * bevel, 112 - 2 * bevel, 5.5 - bevel);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 1.6,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3,
      curveSegments: 8,
    });
  }, []);
  const collarGeo = useMemo(() => createToggleCollarGeometry(), []);
  const batGeo = useMemo(() => createToggleBatGeometry(), []);
  const domeGeo = useMemo(() => createBeaconDomeGeometry(), []);

  useEffect(() => {
    return () => {
      plateGeo.dispose();
      innerPlateGeo.dispose();
      collarGeo.dispose();
      batGeo.dispose();
      domeGeo.dispose();
    };
  }, [plateGeo, innerPlateGeo, collarGeo, batGeo, domeGeo]);

  // True 3D hollow molded rounded-rectangle glass cover geometry matching the reference hood.
  const hoodW = mobile ? w * 1.15 : w * 1.26;
  const hoodH = mobile ? h * 1.42 : h * 1.08;
  const hoodD = mobile ? 24 : 44;
  const hoodCorner = mobile ? 9 : 14;
  const hoodWall = mobile ? 1.1 : 1.9;
  const hingeZ = mobile ? 3.8 : 6.5;

  const hoodGeo = useMemo(
    () => createGlassHoodGeometry(hoodW, hoodH, hoodD, hoodCorner, hoodWall),
    [hoodW, hoodH, hoodD, hoodCorner, hoodWall],
  );
  useEffect(() => () => hoodGeo.dispose(), [hoodGeo]);

  // Custom GLSL shaders for the 2-pass molded glass cover, fluted beacon dome, and volumetric halo.
  const materials = useMemo(() => ({
    collar: createBlackMetalMaterial(false),
    bat: createBlackMetalMaterial(true),
    glassBack: createSafetyCoverGlassMaterial(0),
    glassFront: createSafetyCoverGlassMaterial(1),
    dome: createBeaconDomeMaterial(),
    halo: createBeaconHaloMaterial(),
  }), []);
  const shaderMatsRef = useRef(materials);
  useEffect(() => {
    shaderMatsRef.current = materials;
    return () => Object.values(materials).forEach((mat) => mat.dispose());
  }, [materials]);

  const bulbScale = mobile ? 0.62 : 1;
  const bulbX = x + w / 2;
  const bulbZ = mobile ? -16 : -22;

  useFrame(({ invalidate }, rawDt) => {
    const dt = Math.min(rawDt, 0.064);
    const anim = animRef.current;

    const targetCover = open ? openAngle : 0;
    const targetDeploy = open ? 1 : 0;

    if (reducedMotion) {
      anim.coverAngle = targetCover;
      anim.leverTilt = targetTilt;
      anim.deploy = targetDeploy;
    } else {
      anim.coverAngle = THREE.MathUtils.damp(anim.coverAngle, targetCover, 13, dt);
      anim.leverTilt = THREE.MathUtils.damp(anim.leverTilt, targetTilt, 26, dt);
      anim.deploy = THREE.MathUtils.clamp(anim.deploy + dt * (open ? 2.75 : -3.4), 0, 1);
    }

    if (hingeRef.current) {
      hingeRef.current.rotation.x = anim.coverAngle;
    }
    if (leverRef.current) {
      leverRef.current.rotation.x = anim.leverTilt;
    }
    if (shadowRef.current) {
      // Shift subtle cast shadow under the bat stalk to reinforce tilt depth in orthographic view.
      shadowRef.current.position.y = -Math.sin(anim.leverTilt) * 24 - 4;
      shadowRef.current.scale.y = 1 + Math.abs(Math.sin(anim.leverTilt)) * 1.7;
    }

    const phase = reducedMotion ? 0.35 : alertBeaconPhase(performance.now());
    const { lift, light } = beaconDeployment(anim.deploy);
    if (bulbLiftRef.current) {
      bulbLiftRef.current.visible = anim.deploy > 0;
      bulbLiftRef.current.position.y = lift;
    }

    // Update world-space bulb anchor for the custom glass cover shader.
    if (bulbCenterRef.current) {
      bulbCenterRef.current.getWorldPosition(anim.bulbWorld);
    }

    // A small pool of reflected light follows the rotating lens across the case.
    const flash = Math.max(0, Math.cos(phase)) ** 6;
    const intensity = light * (0.32 + 0.68 * flash);
    if (lightRef.current) {
      lightRef.current.visible = light > 0;
      lightRef.current.position.set(Math.sin(phase) * 26, 19, 51);
      lightRef.current.intensity = (mobile ? 4100 : 10000) * intensity;
    }

    const openness = Math.min(1, anim.coverAngle / openAngle);
    const { glassBack, glassFront, dome, halo, bat, collar } = shaderMatsRef.current;
    bat.uniforms.uAlert.value = intensity;
    collar.uniforms.uAlert.value = intensity;
    for (const mat of [glassBack, glassFront]) {
      mat.uniforms.uAlert.value = light;
      mat.uniforms.uPhase.value = phase;
      mat.uniforms.uOpenness.value = openness;
      mat.uniforms.uBulbWorldPos.value.copy(anim.bulbWorld);
    }

    dome.uniforms.uPhase.value = phase;
    dome.uniforms.uActive.value = light;
    halo.uniforms.uPhase.value = phase;
    halo.uniforms.uActive.value = light;

    const settling =
      Math.abs(anim.coverAngle - targetCover) > 0.001 ||
      Math.abs(anim.leverTilt - targetTilt) > 0.001 ||
      anim.deploy !== targetDeploy;

    if (settling || (open && !reducedMotion)) {
      invalidate();
    }
  });

  return (
    <>
      {/* Power Switch + Hinged Molded Glass Safety Cover */}
      <group position={[x + w / 2, -y - h / 2, 0]}>
        <group rotation-z={mobile ? Math.PI / 2 : 0} scale={mobile ? 0.53 : 1}>
          {/* Dark anodized machined mounting bezel plate */}
          <mesh geometry={plateGeo} position={[-25.5 + 1.8, -60 + 1.8, 2]}>
            <meshPhysicalMaterial
              color="#141518"
              map={grain}
              bumpMap={grain}
              bumpScale={0.07}
              metalness={0.38}
              roughness={0.56}
              clearcoat={0.18}
              clearcoatRoughness={0.42}
            />
          </mesh>
          <mesh geometry={innerPlateGeo} position={[-22 + 0.8, -56 + 0.8, 5.8]}>
            <meshStandardMaterial
              color="#0b0c0e"
              metalness={0.32}
              roughness={0.62}
              map={grain}
              bumpMap={grain}
              bumpScale={0.13}
            />
          </mesh>

          {/* Four recessed machined stainless hex-socket mounting screws */}
          {SCREW_POSITIONS.map(([sx, sy], idx) => (
            <group key={idx} position={[sx, sy, 8.6]}>
              <mesh>
                <circleGeometry args={[4.45, 28]} />
                <meshBasicMaterial color="#030304" />
              </mesh>
              <mesh scale={[1, 1, 0.38]}>
                <sphereGeometry args={[3.7, 24, 16]} />
                <meshPhysicalMaterial
                  color="#b6b9bc"
                  metalness={0.92}
                  roughness={0.18}
                  envMap={chromeEnv}
                  envMapIntensity={0.8}
                />
              </mesh>
              <mesh rotation-x={Math.PI / 2} position={[0, 0, 0.7]}>
                <cylinderGeometry args={[1.95, 1.95, 1.6, 6]} />
                <meshStandardMaterial color="#090a0c" roughness={0.85} metalness={0.2} />
              </mesh>
            </group>
          ))}

          <mesh geometry={collarGeo} material={materials.collar} position={[0, 0, 8.4]} />

          {/* Deep dark socket well beneath the black pivot ball */}
          <mesh position={[0, 0, 10.6]}>
            <circleGeometry args={[11, 48]} />
            <meshStandardMaterial color="#050607" roughness={0.95} metalness={0.08} />
          </mesh>

          {/* Subtle cast shadow beneath the tilted toggle bat */}
          <mesh ref={shadowRef} position={[4, -5.2, 11.1]}>
            <planeGeometry args={[25, 23]} />
            <shaderMaterial
              transparent
              depthWrite={false}
              vertexShader={`
                varying vec2 offset;
                void main() {
                  offset = uv * 2. - 1.;
                  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
                }
              `}
              fragmentShader={`
                varying vec2 offset;
                void main() {
                  gl_FragColor = vec4(0.,0.,0.,.85 * (1.-smoothstep(.42,1.,length(offset))));
                }
              `}
            />
          </mesh>

          <group ref={leverRef} position={[0, 0, 16]}>
            <mesh geometry={batGeo} material={materials.bat} />
            <mesh position={[0, 0, 40.4]} scale={[1, 1, 0.36]}>
              <sphereGeometry args={[3.8, 32, 16]} />
              <meshPhysicalMaterial
                color="#cc0704"
                emissive="#960200"
                roughness={0.21}
                clearcoat={0.7}
                envMap={chromeEnv}
                envMapIntensity={0.45}
              />
            </mesh>
          </group>
        </group>

        {/* Stationary chassis hinge brackets at the top edge of the switch */}
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * hoodW * 0.24, hoodH * 0.5, hingeZ - 0.8]}
            rotation-z={Math.PI / 2}
          >
            <cylinderGeometry args={[mobile ? 1.8 : 2.5, mobile ? 1.8 : 2.5, hoodW * 0.14, 16]} />
            <meshPhysicalMaterial
              color="#aeb4be"
              metalness={0.92}
              roughness={0.2}
              envMap={chromeEnv}
              envMapIntensity={1.2}
            />
          </mesh>
        ))}

        {/* Hinged 3D Hollow Molded Glass Safety Cover */}
        <group ref={hingeRef} position={[0, hoodH * 0.5, hingeZ]}>
          {/* Polished stainless hinge knuckle bar */}
          <mesh rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[mobile ? 1.65 : 2.25, mobile ? 1.65 : 2.25, hoodW * 0.36, 18]} />
            <meshPhysicalMaterial
              color="#e3e8f0"
              metalness={0.96}
              roughness={0.12}
              envMap={chromeEnv}
              envMapIntensity={1.45}
            />
          </mesh>

          {/* Two-pass custom GLSL molded acrylic/glass hood: back walls then front walls */}
          <mesh geometry={hoodGeo} material={materials.glassBack} renderOrder={1} />
          <mesh geometry={hoodGeo} material={materials.glassFront} renderOrder={2} />
        </group>
      </group>

      {/* Single Pop-Up Alert Bulb rising from the back top edge directly above the Power Switch */}
      <group position={[bulbX, 0, bulbZ]} scale={bulbScale}>
        <group ref={bulbLiftRef}>
          {/* Telescoping stem concealed behind the chassis while retracted */}
          <mesh position={[0, -10, 0]}>
            <cylinderGeometry args={[14.6, 15.2, 22, 32]} />
            <meshStandardMaterial color="#18191c" metalness={0.42} roughness={0.55} />
          </mesh>

          {/* Black gasket, polished retaining ring and threaded lens seat. */}
          <mesh position={[0, 2, 0]}>
            <cylinderGeometry args={[18, 19, 5, 48]} />
            <meshStandardMaterial color="#101114" metalness={0.48} roughness={0.34} />
          </mesh>
          <mesh position={[0, 5.4, 0]}>
            <cylinderGeometry args={[17.3, 18, 1.8, 48]} />
            <meshStandardMaterial
              color="#818384"
              metalness={0.95}
              roughness={0.23}
              envMap={chromeEnv}
              envMapIntensity={0.8}
            />
          </mesh>
          <mesh position={[0, 7.9, 0]}>
            <cylinderGeometry args={[16, 16.8, 3.5, 48]} />
            <meshStandardMaterial color="#202125" metalness={0.58} roughness={0.38} />
          </mesh>

          {/* Reference anchor for world-space bulb coordinates */}
          <object3D ref={bulbCenterRef} position={[0, 26, 0]} />

          {/* Fluted ruby-red glass beacon dome (custom GLSL shader) */}
          <mesh
            geometry={domeGeo}
            material={materials.dome}
            position={[0, 9.2, 0]}
            renderOrder={3}
          />

          {/* Volumetric additive red halo + rotating lighthouse beam flare */}
          <mesh material={materials.halo} position={[0, 26, -6]} renderOrder={4}>
            <planeGeometry args={[128, 128]} />
          </mesh>

          <pointLight
            ref={lightRef}
            color="#ff1a24"
            intensity={0}
            decay={2}
            distance={mobile ? 310 : 440}
            position={[0, 19, 51]}
          />
        </group>
      </group>
    </>
  );
}
