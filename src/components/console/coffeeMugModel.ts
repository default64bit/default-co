import * as THREE from "three";
import type { AsciiObjectProceduralModel } from "@/components/canvasui/AsciiObject";

export const MUG_CAMERA_DIRECTION: readonly [number, number, number] = [0.22, 1.65, 3.85];

const COFFEE_SURFACE_Y = 1.015;
const REDUCED_MOTION_TIME = 2.4;

const STEAM_TENDRIL_VERT = `
uniform float uTime;
uniform float uHeight;
uniform float uBaseRadius;
uniform float uCurlAmp;
uniform float uCurlFreq;
uniform float uSpeed;
uniform float uPhase;
uniform float uDriftX;
uniform float uDriftZ;

varying float vHeight;
varying float vAzimuth;
varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
  float h = uv.y;
  vHeight = h;
  vAzimuth = atan(position.z, position.x);

  float swayMask = smoothstep(0.0, 0.28, h);
  float wavePhase = h * uCurlFreq - uTime * uSpeed + uPhase;
  float wavePhaseZ = h * (uCurlFreq * 0.82) - uTime * (uSpeed * 0.88) + uPhase * 1.63;

  float cx = sin(wavePhase) * uCurlAmp * swayMask + uDriftX * h * h;
  float cz = cos(wavePhaseZ) * (uCurlAmp * 0.72) * swayMask + uDriftZ * h * h;

  float dcxDh = cos(wavePhase) * uCurlFreq * uCurlAmp * swayMask + 2.0 * uDriftX * h;
  float dczDh = -sin(wavePhaseZ) * (uCurlFreq * 0.82) * (uCurlAmp * 0.72) * swayMask + 2.0 * uDriftZ * h;

  vec3 tangent = normalize(vec3(dcxDh / max(uHeight, 0.001), 1.0, dczDh / max(uHeight, 0.001)));
  vec3 right = normalize(cross(tangent, vec3(0.0, 0.0, 1.0)));
  vec3 forward = cross(right, tangent);

  float radius = uBaseRadius * mix(0.68, 1.55, pow(h, 0.72));
  vec3 radial = right * position.x + forward * position.z;
  vec3 displaced = vec3(cx, h * uHeight, cz) + radial * radius;

  vNormal = normalize(normalMatrix * radial);
  vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const STEAM_TENDRIL_FRAG = `
precision highp float;

uniform float uTime;
uniform float uSpeed;
uniform float uPhase;
uniform float uOpacity;
uniform vec3 uColor;

varying float vHeight;
varying float vAzimuth;
varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
  float ndotv = max(dot(normalize(vNormal), normalize(vViewDir)), 0.0);
  float radialSoft = pow(ndotv, 0.92);

  float fadeIn = smoothstep(0.0, 0.14, vHeight);
  float fadeOut = pow(max(1.0 - vHeight, 0.0), 0.7);

  float rise1 = 0.5 + 0.5 * sin(vHeight * 10.5 - uTime * (uSpeed * 1.45) + uPhase);
  float rise2 = 0.5 + 0.5 * sin(vHeight * 17.5 - uTime * (uSpeed * 2.15) + uPhase * 1.85 + vAzimuth * 2.0);
  float billow = mix(0.65, 1.0, rise1 * 0.65 + rise2 * 0.35);

  float alpha = clamp(fadeIn * fadeOut * radialSoft * billow * uOpacity, 0.0, 0.86);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(uColor, alpha);
}
`;

const STEAM_PUFF_VERT = `
varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
  vNormal = normalize(normalMatrix * normal);
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const STEAM_PUFF_FRAG = `
precision highp float;

uniform float uOpacity;
uniform vec3 uColor;

varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
  float ndotv = max(dot(normalize(vNormal), normalize(vViewDir)), 0.0);
  float alpha = clamp(pow(ndotv, 1.35) * uOpacity, 0.0, 0.82);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(uColor, alpha);
}
`;

interface TendrilSpec {
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly height: number;
  readonly baseRadius: number;
  readonly curlAmp: number;
  readonly curlFreq: number;
  readonly speed: number;
  readonly phase: number;
  readonly driftX: number;
  readonly driftZ: number;
  readonly opacity: number;
}

const STEAM_TENDRILS: readonly TendrilSpec[] = [
  {
    name: "steam-tendril-center",
    x: 0.0,
    z: 0.02,
    height: 1.08,
    baseRadius: 0.082,
    curlAmp: 0.135,
    curlFreq: 5.4,
    speed: 2.1,
    phase: 0.0,
    driftX: 0.02,
    driftZ: -0.02,
    opacity: 0.82,
  },
  {
    name: "steam-tendril-left",
    x: -0.23,
    z: -0.06,
    height: 0.9,
    baseRadius: 0.066,
    curlAmp: 0.115,
    curlFreq: 5.9,
    speed: 1.85,
    phase: 2.05,
    driftX: -0.085,
    driftZ: -0.03,
    opacity: 0.72,
  },
  {
    name: "steam-tendril-right",
    x: 0.23,
    z: 0.07,
    height: 0.94,
    baseRadius: 0.068,
    curlAmp: 0.12,
    curlFreq: 5.6,
    speed: 1.98,
    phase: 4.15,
    driftX: 0.09,
    driftZ: 0.04,
    opacity: 0.74,
  },
];

interface PuffSpec {
  readonly baseX: number;
  readonly baseZ: number;
  readonly maxRise: number;
  readonly baseRadius: number;
  readonly speed: number;
  readonly offset: number;
  readonly phase: number;
  readonly peakOpacity: number;
}

const STEAM_PUFFS: readonly PuffSpec[] = [
  { baseX: -0.12, baseZ: 0.04, maxRise: 1.06, baseRadius: 0.085, speed: 0.42, offset: 0.05, phase: 0.4, peakOpacity: 0.56 },
  { baseX: 0.04, baseZ: -0.06, maxRise: 1.12, baseRadius: 0.095, speed: 0.38, offset: 0.22, phase: 1.7, peakOpacity: 0.62 },
  { baseX: 0.14, baseZ: 0.02, maxRise: 0.98, baseRadius: 0.08, speed: 0.45, offset: 0.39, phase: 2.9, peakOpacity: 0.54 },
  { baseX: -0.05, baseZ: -0.02, maxRise: 1.08, baseRadius: 0.09, speed: 0.4, offset: 0.56, phase: 4.1, peakOpacity: 0.58 },
  { baseX: 0.1, baseZ: -0.08, maxRise: 0.96, baseRadius: 0.078, speed: 0.43, offset: 0.73, phase: 5.2, peakOpacity: 0.52 },
  { baseX: -0.16, baseZ: -0.04, maxRise: 0.92, baseRadius: 0.082, speed: 0.41, offset: 0.89, phase: 3.4, peakOpacity: 0.54 },
];

function createMugBodyGeometry(): THREE.LatheGeometry {
  // Ordered bottom-center -> outer wall -> rounded thick lip -> hollow inner wall -> inner floor.
  // In Three.js LatheGeometry this produces outward normals on the exterior and inward normals inside.
  const profile: Array<{ r: number; y: number; color: number }> = [
    { r: 0.001, y: 0.0, color: 0x8d9592 },
    { r: 0.39, y: 0.0, color: 0x8d9592 },
    { r: 0.43, y: 0.035, color: 0x9aa29f },
    { r: 0.46, y: 0.11, color: 0xd4dad7 },
    { r: 0.482, y: 0.32, color: 0xe6eae8 },
    { r: 0.496, y: 0.68, color: 0xedf1ef },
    { r: 0.506, y: 1.0, color: 0xf2f6f4 },
    { r: 0.51, y: 1.055, color: 0xfafdfc },
    { r: 0.496, y: 1.098, color: 0xffffff },
    { r: 0.468, y: 1.112, color: 0xffffff },
    { r: 0.438, y: 1.096, color: 0xedf1ef },
    { r: 0.424, y: 1.05, color: 0xc5cdca },
    { r: 0.418, y: 0.86, color: 0xaab2af },
    { r: 0.413, y: 0.56, color: 0x9fa7a4 },
    { r: 0.408, y: 0.24, color: 0x949c99 },
    { r: 0.372, y: 0.125, color: 0x868e8b },
    { r: 0.001, y: 0.11, color: 0x7c8481 },
  ];

  const points = profile.map((p) => new THREE.Vector2(p.r, p.y));
  const radialSegments = 48;
  const geometry = new THREE.LatheGeometry(points, radialSegments);
  geometry.computeVertexNormals();

  // Assign per-ring ceramic shading colors so the rim lip and foot band separate clearly in ASCII.
  const position = geometry.getAttribute("position");
  const ringCount = profile.length;
  const colors = new Float32Array(position.count * 3);
  const scratch = new THREE.Color();
  const normal = geometry.getAttribute("normal");

  for (let i = 0; i < position.count; i++) {
    const ringIdx = i % ringCount;
    scratch.setHex(profile[ringIdx].color);
    // Keep a bright lip above a shaded wall even at a few characters across.
    if (ringIdx >= 2 && ringIdx <= 6) {
      const light = Math.max(0, 0.8 * normal.getZ(i) - 0.6 * normal.getX(i));
      scratch.multiplyScalar(0.08 + 0.92 * light);
    }
    colors[i * 3] = scratch.r;
    colors[i * 3 + 1] = scratch.g;
    colors[i * 3 + 2] = scratch.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  return geometry;
}

function createMugHandleGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.44, 0.9, 0),
    new THREE.Vector3(0.7, 0.93, 0),
    new THREE.Vector3(0.88, 0.74, 0),
    new THREE.Vector3(0.86, 0.43, 0),
    new THREE.Vector3(0.69, 0.23, 0),
    new THREE.Vector3(0.43, 0.25, 0),
  ]);
  const geometry = new THREE.TubeGeometry(curve, 36, 0.078, 16, false);
  // Subtle ergonomic strap flattening in Z
  geometry.scale(1, 1, 0.78);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Builds a procedural 3D ceramic coffee mug with dark espresso, crema ring,
 * C-shaped handle, and animated volumetric 3D steam plumes designed to render
 * cleanly through the WebGL2 ASCII post-processing shader from every orbit angle.
 */
export function createCoffeeMugModel(): AsciiObjectProceduralModel {
  const root = new THREE.Group();
  root.name = "coffee-mug-root";
  // Slight initial yaw so the handle reads cleanly in 3/4 profile on load.
  root.rotation.y = -0.22;

  const mugGroup = new THREE.Group();
  mugGroup.name = "coffee-mug-body-group";
  root.add(mugGroup);

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.4,
    metalness: 0.07,
  });
  const bodyMesh = new THREE.Mesh(createMugBodyGeometry(), bodyMaterial);
  bodyMesh.name = "coffee-mug-body";
  mugGroup.add(bodyMesh);

  const handleMaterial = new THREE.MeshStandardMaterial({
    color: 0xe6eae8,
    roughness: 0.4,
    metalness: 0.08,
  });
  const handleMesh = new THREE.Mesh(createMugHandleGeometry(), handleMaterial);
  handleMesh.name = "coffee-mug-handle";
  mugGroup.add(handleMesh);

  // Glossy dark espresso liquid sitting inside the hollow cup
  const coffeeGeometry = new THREE.CircleGeometry(0.418, 40);
  coffeeGeometry.rotateX(-Math.PI / 2);
  const coffeeMaterial = new THREE.MeshStandardMaterial({
    color: 0x120b08,
    roughness: 0.32,
    metalness: 0.12,
  });
  const coffeeMesh = new THREE.Mesh(coffeeGeometry, coffeeMaterial);
  coffeeMesh.name = "coffee-liquid";
  coffeeMesh.position.y = COFFEE_SURFACE_Y;
  mugGroup.add(coffeeMesh);

  // Warm subtle crema meniscus ring around the inner rim
  const cremaGeometry = new THREE.RingGeometry(0.355, 0.416, 40);
  cremaGeometry.rotateX(-Math.PI / 2);
  const cremaMaterial = new THREE.MeshStandardMaterial({
    color: 0x947558,
    roughness: 0.46,
    metalness: 0.04,
  });
  const cremaMesh = new THREE.Mesh(cremaGeometry, cremaMaterial);
  cremaMesh.name = "coffee-crema";
  cremaMesh.position.y = COFFEE_SURFACE_Y + 0.004;
  mugGroup.add(cremaMesh);

  // Rising 3D volumetric steam tendrils + vapor micro-puffs above the coffee surface
  const steamGroup = new THREE.Group();
  steamGroup.name = "coffee-steam-group";
  root.add(steamGroup);

  const steamColor = new THREE.Color(0.92, 0.96, 0.95);
  const tendrilMaterials: THREE.ShaderMaterial[] = [];

  for (const spec of STEAM_TENDRILS) {
    const geometry = new THREE.CylinderGeometry(1, 1, 1, 12, 30, true);
    const material = new THREE.ShaderMaterial({
      vertexShader: STEAM_TENDRIL_VERT,
      fragmentShader: STEAM_TENDRIL_FRAG,
      uniforms: {
        uTime: { value: REDUCED_MOTION_TIME },
        uHeight: { value: spec.height },
        uBaseRadius: { value: spec.baseRadius },
        uCurlAmp: { value: spec.curlAmp },
        uCurlFreq: { value: spec.curlFreq },
        uSpeed: { value: spec.speed },
        uPhase: { value: spec.phase },
        uDriftX: { value: spec.driftX },
        uDriftZ: { value: spec.driftZ },
        uOpacity: { value: spec.opacity },
        uColor: { value: steamColor.clone() },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = spec.name;
    mesh.position.set(spec.x, COFFEE_SURFACE_Y + 0.02, spec.z);
    mesh.renderOrder = 2;
    steamGroup.add(mesh);
    tendrilMaterials.push(material);
  }

  const puffEntries: Array<{
    spec: PuffSpec;
    mesh: THREE.Mesh;
    material: THREE.ShaderMaterial;
  }> = [];

  for (let i = 0; i < STEAM_PUFFS.length; i++) {
    const spec = STEAM_PUFFS[i];
    const geometry = new THREE.SphereGeometry(1, 12, 10);
    const material = new THREE.ShaderMaterial({
      vertexShader: STEAM_PUFF_VERT,
      fragmentShader: STEAM_PUFF_FRAG,
      uniforms: {
        uOpacity: { value: 0 },
        uColor: { value: steamColor.clone() },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `steam-puff-${i}`;
    mesh.renderOrder = 3;
    steamGroup.add(mesh);
    puffEntries.push({ spec, mesh, material });
  }

  const update = (elapsed: number, _delta: number, reducedMotion: boolean) => {
    const t = reducedMotion ? REDUCED_MOTION_TIME : elapsed + REDUCED_MOTION_TIME;

    for (let i = 0; i < tendrilMaterials.length; i++) {
      tendrilMaterials[i].uniforms.uTime.value = t;
    }

    for (let i = 0; i < puffEntries.length; i++) {
      const { spec, mesh, material } = puffEntries[i];
      const raw = (t * spec.speed + spec.offset) % 1;
      const p = raw < 0 ? raw + 1 : raw;

      const curlRadius = 0.095 * (0.25 + p);
      mesh.position.set(
        spec.baseX + Math.sin(p * 6.4 + spec.phase) * curlRadius,
        COFFEE_SURFACE_Y + 0.06 + p * spec.maxRise,
        spec.baseZ + Math.cos(p * 5.2 + spec.phase) * curlRadius * 0.8,
      );

      const scale = spec.baseRadius * (0.62 + p * 0.95);
      mesh.scale.set(scale, scale * (1.1 + p * 0.25), scale);

      const fadeIn = Math.min(1, p / 0.18);
      const fadeOut = Math.pow(Math.max(0, 1 - p), 1.35);
      material.uniforms.uOpacity.value = spec.peakOpacity * fadeIn * fadeOut;
    }
  };

  // Seed initial pose immediately so the first rendered frame has full rising steam.
  update(0, 0, false);

  // Explicit static bounds keep the mug + rising steam stably centered and pivoted
  // across shader displacement frames and 360-degree OrbitControls dragging.
  const fitBounds = new THREE.Box3(
    new THREE.Vector3(-0.56, -0.02, -0.56),
    new THREE.Vector3(0.94, 2.02, 0.56),
  );

  return {
    object: root,
    update,
    fitBounds,
  };
}
