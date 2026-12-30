import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import type { SocialChannel } from "@/lib/console/types";
import type { ConsoleHardwareState } from "./ConsoleShell";
import { alertBeaconPhase, alertBulbAnchor } from "./alertBeacon";

// The console uses an orthographic camera. Project the small change in depth
// locally so the pressed edge recedes while the surrounding socket stays put.
const vertexShader = /* glsl */ `
  uniform vec2 tilt;
  uniform float travel;
  varying vec2 p;
  void main() {
    p = uv * 2.0 - 1.0;
    float depth = -dot(p, tilt) * 0.055 - travel * 0.09;
    vec3 face = position;
    face.xy *= 1.0 + depth * 0.44;
    face.xy += 0.011 * tilt;
    face.y -= travel * 0.024;
    face.z += depth * 0.5;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(face, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D icon, grain;
  uniform vec2 tilt, bulbDir;
  uniform float travel, light, power, contact, alert, bulbPhase, bulbAtten;
  varying vec2 p;

  float band(float x, float width) {
    float t = x / width;
    return exp(-t * t);
  }

  void main() {
    // Distance in half-key units, measured inwards from the rounded lip.
    vec2 q = abs(p) - 0.59;
    vec2 corner = max(q, 0.0);
    float d = 0.38 - length(corner) - min(max(q.x,q.y), 0.0);
    float aa = max(fwidth(d), 0.001);
    if (d < -aa) discard;
    vec2 outward = sign(p) * corner / max(length(corner), 0.001);
    float bevel = 1.0 - smoothstep(0.0, 0.19, d);
    vec2 offset = p - tilt * 0.78;
    float touch = exp(-1.8 * dot(offset, offset));
    vec2 slope = (0.115 + 0.026 * dot(p,p)) * p + 0.065 * tilt + bevel * outward * 0.7;
    slope -= contact * 0.058 * offset * touch;
    slope -= travel * (0.29 * offset * touch + vec2(0.0, 0.05));
    vec3 normal = normalize(vec3(slope, 1.0));

    // Trace through the domed cover to the recessed monochrome display.
    vec3 ray = refract(vec3(0.0, 0.0, -1.0), normal, 1.0 / 1.49);
    vec2 bend = ray.xy * (0.21 + 0.06 * travel) / -ray.z;
    vec2 st = (p + bend) / 1.28 + 0.5;
    float glyph = texture2D(icon, st).a;

    // The same fine mould grain as the keypad, muted under smoked glass.
    float textureGrain = texture2D(grain, p * 0.23).r - 0.66;
    float display = smoothstep(0.02, 0.14, d);
    vec3 col = mix(vec3(0.078), vec3(0.145, 0.15, 0.155), display);
    col += textureGrain * 0.074 + 0.013 * p.y;
    col += light * vec3(0.038, 0.083, 0.067) * (0.6 + touch) * display * power;
    col = mix(col, vec3(0.90, 0.90, 0.88) * power, glyph * display);

    // Broad, diffuse reflection from above. Keep the bottom edge in shadow.
    vec3 reflected = reflect(vec3(0.0, 0.0, -1.0), normal);
    float strip = dot(reflected.xy, vec2(-0.47, 0.88));
    float sheen = 0.067 * band(strip - 0.235, 0.115) + contact * touch * 0.018;
    float edge = max(0.0, dot(outward, vec2(-0.46, 0.89)));
    float rim = band(d - 0.032, max(aa * 0.7, 0.023));
    col += sheen + rim * (0.036 + 0.23 * edge);

    // Sweeping crimson catchlight from the single pop-up alert bulb.
    if (alert > 0.001) {
      vec3 beam = normalize(vec3(sin(bulbPhase), -0.25, cos(bulbPhase)));
      float frontFlash = 0.5 + 0.5 * cos(bulbPhase);
      float sweep = 0.25 + 0.75 * pow(max(0.0, dot(vec3(-bulbDir, 0.5), beam)) * 0.55 + frontFlash * 0.45, 1.8);
      float bulbEdge = max(0.0, dot(outward, bulbDir));
      float domeCatch = max(0.0, dot(normal, normalize(vec3(bulbDir, 0.65))));
      vec3 redWash = vec3(1.0, 0.11, 0.14) * alert * sweep * bulbAtten;
      col += redWash * (0.14 * domeCatch + rim * (0.16 + 0.52 * bulbEdge));
    }
    gl_FragColor = vec4(col, smoothstep(-aa * 0.5, aa * 0.5, d));
  }
`;

export function SocialLens({
  state,
  channel,
  grain,
}: {
  state: ConsoleHardwareState;
  channel: SocialChannel;
  grain: THREE.Texture;
}) {
  const [x, y, size] = state.layout.controls[channel];
  const [bulbX, bulbY] = alertBulbAnchor(state.layout.controls.rocker, state.isMobileLayout);
  const dxBulb = bulbX - (x + size / 2);
  const dyBulb = -(bulbY - (y + size * 0.47));
  const distBulb = Math.hypot(dxBulb, dyBulb) || 1;
  const bulbAtten = 1 / (1 + distBulb * (state.isMobileLayout ? 0.0014 : 0.0009));

  const svg = useTexture(`/console/${channel}.svg`);
  // Rasterize the vector at 4x so refraction still samples a crisp edge at DPR 2.
  const icon = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    canvas.getContext("2d")!.drawImage(svg.image as HTMLImageElement, 0, 0, 256, 256);
    return new THREE.CanvasTexture(canvas);
  }, [svg]);
  useEffect(() => () => icon.dispose(), [icon]);
  const material = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      icon: { value: icon },
      grain: { value: grain },
      tilt: { value: new THREE.Vector2() },
      bulbDir: { value: new THREE.Vector2(dxBulb / distBulb, dyBulb / distBulb) },
      travel: { value: 0 },
      contact: { value: 0 },
      light: { value: 0 },
      power: { value: 1 },
      alert: { value: 0 },
      bulbPhase: { value: 0 },
      bulbAtten: { value: bulbAtten },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [icon, grain],
  );

  useFrame(({ invalidate }, dt) => {
    if (!material.current) return;
    const u = material.current.uniforms;
    const point = state.keyContact.get();
    const local = point?.key === channel ? point : null;
    const down = local?.down || state.activeSocial === channel;
    const reduced = state.reducedMotion;
    let moving = false;
    function follow(from: number, to: number, rate: number) {
      if (reduced || Math.abs(to - from) < 0.001) return to;
      moving = true;
      return THREE.MathUtils.damp(from, to, rate, Math.min(dt, 0.04));
    }
    const tilt: THREE.Vector2 = u.tilt.value;
    tilt.x = follow(tilt.x, local && !reduced ? local.x : 0, 24);
    tilt.y = follow(tilt.y, local && !reduced ? -local.y : 0, 24);
    u.contact.value = follow(u.contact.value, local && !reduced ? 1 : 0, 24);
    u.travel.value = follow(u.travel.value, down && !reduced ? 1 : 0, down ? 42 : 22);
    u.light.value = follow(u.light.value, down ? 1 : 0, down ? 42 : 16);
    u.power.value = state.power === "off" ? 0.32 : 1;
    u.alert.value = follow(u.alert.value, state.alertBeaconActive ? 1 : 0, state.alertBeaconActive ? 10.5 : 14);
    u.bulbDir.value.set(dxBulb / distBulb, dyBulb / distBulb);
    u.bulbAtten.value = bulbAtten;
    u.bulbPhase.value = reduced ? 0.35 : alertBeaconPhase(performance.now());
    if (moving || (state.alertBeaconActive && !reduced)) invalidate();
  });

  return (
    <mesh position={[x + size / 2, -y - size * 0.47, 24]} scale={size * 0.96}>
      <planeGeometry args={[1, 1, 8, 8]} />
      <shaderMaterial
        ref={material}
        transparent
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
      />
    </mesh>
  );
}
