"use client";

import { useEffect, useRef } from "react";
import type { PowerState } from "./useConsolePrototypeState";

interface CrtGlassOverlayProps {
  power: PowerState;
  alertActive: boolean;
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
uniform float u_power; // 1.0 = on, 0.0 = off
uniform float u_alert; // 1.0 = red beacon sweeping

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec2 uv = v_uv;
  vec2 centered = uv - 0.5;

  // Subtle barrel warp coordinates for glass sheen & scanlines
  float r2 = dot(centered, centered);
  vec2 barrelUv = centered * (1.0 + 0.14 * r2) + 0.5;

  // Scanlines
  float scan = sin(barrelUv.y * 260.0) * 0.5 + 0.5;
  float scanDark = mix(0.0, 0.14, scan) * u_power;

  // CRT inner tube vignette
  float vig = smoothstep(0.32, 0.76, length(centered * vec2(1.05, 1.12)));

  // Animated phosphor micro-grain
  float grain = (hash(floor(uv * 240.0) + fract(u_time * 17.3)) - 0.5) * 0.055;

  // Top-right curved diagonal glass reflection streak (matching Figma)
  vec2 glarePos = uv - vec2(0.86, 0.80);
  float rotX = glarePos.x * 0.82 - glarePos.y * 0.57;
  float rotY = glarePos.x * 0.57 + glarePos.y * 0.82;
  float glareSpot = exp(-(rotX * rotX * 260.0 + rotY * rotY * 42.0));
  float softRim = exp(-pow(length((uv - vec2(0.18, 0.90)) * vec2(1.3, 2.4)), 2.0) * 6.0) * 0.12;

  // Sweeping red reflection on the glass when Alert Beacon is active
  float sweepAngle = u_time * 4.4;
  vec2 sweepDir = vec2(cos(sweepAngle), sin(sweepAngle));
  float sweepGlow = max(0.0, dot(normalize(centered + vec2(0.0001)), sweepDir));
  float alertSpec = pow(sweepGlow, 3.0) * (0.16 + 0.18 * vig) * u_alert;

  vec3 col = vec3(0.0);
  float alpha = 0.0;

  // Vignette + scanlines darken slightly
  alpha += vig * 0.42 + scanDark;

  // Add subtle cool phosphor sheen + white curved glare
  vec3 sheen = vec3(0.84, 0.94, 0.92) * (glareSpot * 0.42 + softRim);
  vec3 redReflect = vec3(1.0, 0.14, 0.16) * alertSpec;
  vec3 grainRgb = vec3(0.75, 0.85, 0.82) * max(0.0, grain);

  col = sheen + redReflect + grainRgb;
  alpha = clamp(alpha + glareSpot * 0.34 + softRim + alertSpec * 0.8 + abs(grain), 0.0, 0.88);

  outColor = vec4(col, alpha);
}
`;

/**
 * PROTOTYPE: pointer-events: none WebGL2/GLSL CRT glass shader overlay (ADR-0002).
 * Renders curved specular reflection, scanlines, micro-grain, vignette, and live
 * red Alert Beacon reflection over real selectable DOM terminal content.
 */
export function CrtGlassOverlay({ power, alertActive }: CrtGlassOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ power, alertActive });
  useEffect(() => {
    stateRef.current = { power, alertActive };
  }, [power, alertActive]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: false });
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

    let raf = 0;
    const start = performance.now();

    const render = (now: number) => {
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
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      raf = window.requestAnimationFrame(render);
    };

    raf = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(raf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buf);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full rounded-[inherit]"
    />
  );
}
