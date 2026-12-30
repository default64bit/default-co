// Ported from Argoman V5's design-system/glass/shaders.ts. The backdrop
// lens and the lit surface share one WebGL2 context. Only the lens map is
// exported on resize; the terminal itself never becomes a canvas texture.
const vertexShader = `#version 300 es
out vec2 uv;
void main() {
  vec2 position = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  uv = vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5);
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const glassShader = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 fragColor;
uniform vec2 size;
uniform float radius, depth, time, power, alert;
uniform vec3 tint;
uniform bool lensMap, signalGlass;
uniform vec2 parallax;

float edgeDistance(vec2 p) {
  vec2 q = abs(p) - max(size * 0.5 - radius, 0.0);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

// Argoman's live backdrop shader encodes the displacement vector in R/G.
vec4 backdropLens(vec2 point) {
  vec2 offset = point - clamp(point, vec2(radius), size - radius);
  float distance = length(offset);
  float shoulder = clamp((distance - radius + depth) / depth, 0.0, 1.0);
  float bend = 127.0 * shoulder * shoulder / max(distance, 1.0);
  vec2 displacement = offset * bend;
  if (signalGlass) {
    // The signal pixels sit well inside the rim. Carry a little curvature
    // through the face so the ends of the waveform follow the tube.
    vec2 p = point / size * 2.0 - 1.0;
    displacement += 72.0 * p * dot(p, p) * (1.0 - shoulder);
  }
  return vec4((128.0 - displacement) / 255.0, 0.0, 1.0);
}

float grain(vec2 p) {
  vec3 n = fract(vec3(p.xyx) * .1031);
  n += dot(n, n.yzx + 33.33);
  return fract((n.x + n.y) * n.z);
}

// The reflection is in glass coordinates. The separate SVG filter samples
// the browser's live backdrop for the actual content behind the glass.
float reflection(vec2 point) {
  vec2 q = point / size - vec2(.9, .08);
  if (signalGlass) {
    vec2 drift = vec2(.018 * sin(time * .85), .016 * cos(time * .68));
    // Keep the brightest part off the last column of the typing meter.
    q = mix(uv, point / size, .38) - vec2(.892, .19) - parallax - drift * power;
    q *= vec2(.82, .49);
  }
  vec2 axis = vec2(.515, .857);
  float along = dot(q, axis);
  float across = dot(q, vec2(axis.y, -axis.x));
  vec2 spot = vec2(across, max(0.0, abs(along) - .026)) / .018;
  return .52 * exp(-dot(spot,spot)) + .065 * exp(-dot(q,q) * 110.0);
}

void main() {
  if (lensMap) {
    fragColor = backdropLens(uv * size);
    return;
  }
  vec2 centered = uv - .5;
  vec2 p = centered * size;
  float distance = edgeDistance(p);
  float spread = max(2.0, depth * 0.18);
  vec2 gradient = vec2(
    edgeDistance(p + vec2(spread, 0.0)) - edgeDistance(p - vec2(spread, 0.0)),
    edgeDistance(p + vec2(0.0, spread)) - edgeDistance(p - vec2(0.0, spread))
  );
  vec2 normal = gradient / max(length(gradient), 0.001);
  float shoulder = pow(1.0 - smoothstep(0.0, depth, -distance), 1.45);
  float bend = 0.8 * depth * shoulder * 0.72;
  vec2 point = uv * size - normal * bend;
  vec2 light = normalize(vec2(1.0, -1.0));
  float rim = (1.0 - smoothstep(0.0, 2.2, -distance)) * 0.8;
  float highlight = rim * (0.14 + 0.35 * max(0.0, dot(normal, light)));

  vec2 curved = centered * (1.0 + 0.14 * dot(centered, centered));
  float scan = .5 + .5 * sin(curved.y * size.y * 2.1);
  float vignette = smoothstep(.32, .73, length(curved));
  float noise = grain(gl_FragCoord.xy + floor(time * 20.0));
  float glare = reflection(point) + .045 * shoulder;
  if (signalGlass) {
    // A broader overhead reflection makes the curved shoulder visible
    // against black, outside the bright red phosphor.
    float band = uv.y + .17 * uv.x - .16 - parallax.y;
    glare += .065 * exp(-band * band * 65.0) + .035 * shoulder;
    highlight *= 1.28;
    scan *= 1.7;
  }
  float sweep = dot(centered / max(length(centered), .001),
                    vec2(cos(time * 5.2), -sin(time * 5.2)));
  float beacon = alert * pow(max(0.0, sweep), 3.0) * (.11 + .23 * vignette);

  // Composite the optical effects with straight alpha so dark text remains
  // selectable and the light at the glass rim survives power-off.
  float shade = .22 * vignette + power * (.048 * scan + .024 * noise);
  vec3 radiance = vec3(highlight) + glare * mix(vec3(.86,.96,.98), tint, .12)
    + tint * noise * .011 * power + vec3(1.,.09,.11) * beacon;
  float alpha = clamp(shade + glare + highlight + beacon, .001, .94);
  fragColor = vec4(radiance / alpha, alpha);
}`;

export type GlassLens = { url: string; width: number; height: number; scale: number };

export function createGlass(canvas: HTMLCanvasElement, signal: boolean) {
  let gl: WebGL2RenderingContext | null;
  try {
    gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: false });
  } catch {
    return;
  }
  if (!gl) return;
  const program = gl.createProgram();
  if (!program) return;
  const attach = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  };
  attach(gl.VERTEX_SHADER, vertexShader);
  attach(gl.FRAGMENT_SHADER, glassShader);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  gl.disable(gl.DITHER);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform1i(uniform("signalGlass"), signal ? 1 : 0);
  const parallax = uniform("parallax");
  const lensMap = uniform("lensMap");
  const time = uniform("time");
  const power = uniform("power");
  const alert = uniform("alert");
  const tint = uniform("tint");

  return {
    resize(width: number, height: number, radius: number, live: boolean): GlassLens | null {
      const depth = radius * (signal ? 1 : 0.84);
      gl.uniform2f(uniform("size"), width, height);
      gl.uniform1f(uniform("radius"), radius);
      gl.uniform1f(uniform("depth"), depth);
      let url: string | undefined;
      if (live) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
        gl.uniform1i(lensMap, 1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        url = canvas.toDataURL();
        gl.uniform1i(lensMap, 0);
      }
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      if (ratio !== 1 || !live) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      return url && url !== "data:," ? { url, width, height, scale: depth * 1.05 } : null;
    },
    draw(
      seconds: number,
      powered: boolean,
      beacon: boolean,
      color: [number, number, number],
      offsetX: number,
      offsetY: number,
    ) {
      gl.uniform2f(parallax, offsetX, offsetY);
      gl.uniform1f(time, seconds);
      gl.uniform1f(power, powered ? 1 : 0);
      gl.uniform1f(alert, beacon ? 1 : 0);
      gl.uniform3fv(tint, color);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gl.deleteProgram(program);
    },
  };
}
