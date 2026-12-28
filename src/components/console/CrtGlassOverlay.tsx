"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { CrtTheme, PowerState } from "@/lib/console/types";

export interface CrtGlassOverlayProps {
  power: PowerState;
  alertActive: boolean;
  theme: CrtTheme;
  reducedMotion: boolean;
}

const VERT_SRC = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision mediump float;
in vec2 v_uv;
out vec4 outColor;

uniform float u_time;
uniform float u_power;
uniform float u_alert;
uniform vec3 u_tint;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec2 uv = v_uv;
  vec2 centered = uv - 0.5;

  // Barrel warp UV for subtle CRT glass curvature on scanlines & reflections
  float r2 = dot(centered, centered);
  vec2 barrelUv = centered * (1.0 + 0.14 * r2) + 0.5;

  // Subtle CRT scanlines
  float scan = sin(barrelUv.y * 280.0) * 0.5 + 0.5;
  float scanDark = mix(0.0, 0.12, scan) * u_power;

  // Recessed tube inner edge vignette
  float vig = smoothstep(0.34, 0.78, length(centered * vec2(1.04, 1.12)));

  // Animated phosphor micro-grain
  float grain = (hash(floor(uv * 240.0) + fract(u_time * 16.7)) - 0.5) * 0.048 * u_power;

  // Curved diagonal glass reflection streak (top-right) + soft top-left rim sheen
  vec2 glarePos = uv - vec2(0.85, 0.81);
  float rotX = glarePos.x * 0.82 - glarePos.y * 0.57;
  float rotY = glarePos.x * 0.57 + glarePos.y * 0.82;
  float glareSpot = exp(-(rotX * rotX * 260.0 + rotY * rotY * 44.0));
  float softRim = exp(-pow(length((uv - vec2(0.18, 0.90)) * vec2(1.3, 2.4)), 2.0) * 6.0) * 0.11;

  // Live sweeping red reflection on the glass when Alert Beacon is active
  float sweepAngle = u_time * 4.8;
  vec2 sweepDir = vec2(cos(sweepAngle), sin(sweepAngle));
  float sweepGlow = max(0.0, dot(normalize(centered + vec2(0.0001)), sweepDir));
  float alertSpec = pow(sweepGlow, 2.8) * (0.16 + 0.2 * vig) * u_alert;

  vec3 sheen = mix(vec3(0.84, 0.92, 0.90), u_tint, 0.22) * (glareSpot * 0.4 + softRim);
  vec3 redReflect = vec3(1.0, 0.14, 0.18) * alertSpec;
  vec3 grainRgb = u_tint * max(0.0, grain);

  vec3 col = sheen + redReflect + grainRgb;
  float alpha = clamp(
    vig * 0.4 + scanDark + glareSpot * 0.32 + softRim + alertSpec * 0.82 + abs(grain),
    0.0,
    0.88
  );

  outColor = vec4(col, alpha);
}
`;

const THEME_TINT: Record<CrtTheme, [number, number, number]> = {
  default: [0.64, 0.92, 0.82],
  green: [0.35, 0.96, 0.48],
  amber: [0.98, 0.72, 0.24],
};

let cachedWebGL2Support: boolean | null = null;
function getWebGL2Snapshot(): boolean {
  if (cachedWebGL2Support !== null) return cachedWebGL2Support;
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    cachedWebGL2Support = Boolean(canvas.getContext("webgl2"));
  } catch {
    cachedWebGL2Support = false;
  }
  return cachedWebGL2Support;
}

const subscribeNoop = () => () => {};
const getServerSnapshot = () => false;

/**
 * pointer-events: none WebGL2/GLSL CRT glass shader overlay (ADR-0002),
 * with an automatic CSS fallback when prefers-reduced-motion is active or WebGL2 is unavailable.
 */
export function CrtGlassOverlay({
  power,
  alertActive,
  theme,
  reducedMotion,
}: CrtGlassOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hasWebGL2 = useSyncExternalStore(
    subscribeNoop,
    getWebGL2Snapshot,
    getServerSnapshot,
  );
  const useShader = hasWebGL2 && !reducedMotion;
  const stateRef = useRef({ power, alertActive, theme });

  useEffect(() => {
    stateRef.current = { power, alertActive, theme };
  }, [power, alertActive, theme]);

  useEffect(() => {
    if (!useShader) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: false });
    } catch {
      gl = null;
    }
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const loc = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, "u_time");
    const uPower = gl.getUniformLocation(prog, "u_power");
    const uAlert = gl.getUniformLocation(prog, "u_alert");
    const uTint = gl.getUniformLocation(prog, "u_tint");

    let raf = 0;
    const start = performance.now();

    const renderFrame = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime, (now - start) / 1000);
      gl.uniform1f(uPower, stateRef.current.power === "off" ? 0.0 : 1.0);
      gl.uniform1f(uAlert, stateRef.current.alertActive ? 1.0 : 0.0);
      const [r, g, b] = THEME_TINT[stateRef.current.theme];
      gl.uniform3f(uTint, r, g, b);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      raf = window.requestAnimationFrame(renderFrame);
    };

    raf = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(raf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buf);
    };
  }, [useShader]);

  if (useShader) {
    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 h-full w-full rounded-[inherit]"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 rounded-[inherit]"
      style={{
        background: alertActive
          ? "radial-gradient(circle at 82% 18%, rgba(255,48,64,0.22), transparent 55%), radial-gradient(circle at 50% 50%, transparent 58%, rgba(0,0,0,0.48) 100%)"
          : "linear-gradient(135deg, rgba(255,255,255,0.06) 0%, transparent 28%, transparent 72%, rgba(0,0,0,0.36) 100%), radial-gradient(circle at 50% 50%, transparent 60%, rgba(0,0,0,0.45) 100%)",
      }}
    />
  );
}
