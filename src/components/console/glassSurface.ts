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
uniform float radius, depth, time, power, alert, alertPhase;
uniform float vhsIntensity, vhsTime, vhsCreaseNoise;
uniform vec3 tint;
uniform bool lensMap, signalGlass;
uniform vec2 bulbOrigin;

const float PI = 3.14159265;

float vhsHash(vec2 v) {
  return fract(sin(dot(v, vec2(89.44, 19.36))) * 22189.22);
}

float vhsIHash(vec2 v, vec2 r) {
  float h00 = vhsHash(floor(v * r + vec2(0.0, 0.0)) / r);
  float h10 = vhsHash(floor(v * r + vec2(1.0, 0.0)) / r);
  float h01 = vhsHash(floor(v * r + vec2(0.0, 1.0)) / r);
  float h11 = vhsHash(floor(v * r + vec2(1.0, 1.0)) / r);
  vec2 ip = smoothstep(vec2(0.0), vec2(1.0), mod(v * r, 1.0));
  return (h00 * (1.0 - ip.x) + h10 * ip.x) * (1.0 - ip.y)
    + (h01 * (1.0 - ip.x) + h11 * ip.x) * ip.y;
}

float vhsNoise(vec2 v) {
  float sum = 0.0;
  float s = 2.0;
  for (int i = 1; i < 6; i++) {
    sum += vhsIHash(v + vec2(float(i)), vec2(2.0 * s)) / s;
    s *= 2.0;
  }
  return sum;
}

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
    // Keep the brightest part stationary and off the last column of the typing meter.
    q = mix(uv, point / size, .38) - vec2(.892, .19);
    q *= vec2(.82, .49);
  }
  vec2 axis = vec2(.515, .857);
  float along = dot(q, axis);
  float across = dot(q, vec2(axis.y, -axis.x));
  vec2 spot = vec2(across, max(0.0, abs(along) - .026)) / .018;
  float strength = signalGlass ? .52 : .24;
  float halo = signalGlass ? .065 : .032;
  return strength * exp(-dot(spot,spot)) + halo * exp(-dot(q,q) * 110.0);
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
  float vignette = smoothstep(signalGlass ? .32 : .42, .80, length(curved));
  float noise = grain(gl_FragCoord.xy + floor(time * 20.0));
  float glare = reflection(point) + (signalGlass ? .045 : .018) * shoulder;
  if (signalGlass) {
    // A broader overhead reflection makes the curved shoulder visible
    // against black, outside the bright red phosphor.
    float band = uv.y + .17 * uv.x - .16;
    glare += .065 * exp(-band * band * 65.0) + .035 * shoulder;
    highlight *= 1.28;
    scan *= 1.7;
  } else {
    highlight *= 0.65;
  }
  // Single pop-up alert bulb illumination originating from bulbOrigin (top-right above power switch).
  vec2 aspect = vec2(size.x / max(size.y, 1.0), 1.0);
  vec2 toBulb = (bulbOrigin - uv) * aspect;
  float bulbDist = length(toBulb);
  vec2 dirToBulb = toBulb / max(bulbDist, 0.001);
  // Sweeping beam from the rotating parabolic reflector (sweeps from right across the console to left).
  vec2 beam2D = normalize(vec2(sin(alertPhase), 0.42 + 0.35 * cos(alertPhase)));
  float beamAlign = max(0.0, dot(-dirToBulb, beam2D));
  float frontFlash = 0.5 + 0.5 * cos(alertPhase);
  float sweep = 0.22 + 0.78 * pow(beamAlign * 0.62 + frontFlash * 0.38, 2.0);
  float falloff = 1.0 / (1.0 + bulbDist * bulbDist * (signalGlass ? 0.55 : 0.48));
  float bulbRim = rim * (0.25 + 0.85 * max(0.0, dot(normal, dirToBulb)));
  float bulbShoulder = shoulder * (0.2 + 0.8 * max(0.0, dot(normal, dirToBulb)));
  float beaconWash = alert * sweep * falloff * (0.048 + 0.14 * vignette + 0.18 * bulbShoulder);
  float beaconEdge = alert * sweep * (0.38 + 0.62 * falloff) * bulbRim * 0.54;
  float beacon = beaconWash + beaconEdge;

  // Intermittent worn-VHS tape artifact pass on the primary CRT Screen (inspired by Canvas UI VHS).
  // Runs only during short random bursts so idle reading stays razor-sharp and undisturbed.
  float vhsShade = 0.0;
  vec3 vhsRadiance = vec3(0.0);
  if (!signalGlass && power > 0.5 && vhsIntensity > 0.001) {
    // Flip Y to bottom-up tape coordinates so head-switching noise sits at the bottom edge.
    vec2 vUv = vec2(uv.x, 1.0 - uv.y);
    float vt = vhsTime;
    float vi = vhsIntensity;

    float lineNoise = vhsNoise(vec2(vUv.y * 100.0, vt * 10.0));
    float wave = (vhsNoise(vec2(vUv.y * 1.4, vt)) - 0.5) * 0.012 * vi;
    vec2 uvn = vec2(vUv.x + wave + (lineNoise - 0.5) * 0.015 * vi, vUv.y);

    // Travelling tape crease / tracking band (tcPhase).
    float creaseScale = max(vhsCreaseNoise, 0.35);
    float creaseWave = sin(uvn.y * 7.0 - vt * PI * 1.35);
    float tcPhase = clamp((creaseWave - 0.86) * creaseScale, 0.0, 0.14) * 7.0 * vi;
    float creaseMask = clamp(tcPhase, 0.0, 1.0);
    float creaseCell = vhsHash(
      vec2(floor(uvn.x * size.x * 0.24), floor(uvn.y * size.y * 0.5)) + floor(vt * 28.0)
    );
    float creaseStatic = step(0.60, creaseCell) * creaseMask;
    float creaseStreak = smoothstep(0.45, 0.92, lineNoise) * creaseMask;
    float creaseRed = clamp((sin((uvn.y + 0.004) * 7.0 - vt * PI * 1.35) - 0.86) * creaseScale, 0.0, 0.14) * 7.0 * vi;
    float creaseCyan = clamp((sin((uvn.y - 0.004) * 7.0 - vt * PI * 1.35) - 0.86) * creaseScale, 0.0, 0.14) * 7.0 * vi;

    // Bottom head-switching noise strip (snPhase).
    float switchHeight = mix(0.024, 0.052, vi);
    float snPhase = (1.0 - smoothstep(0.0, switchHeight, vUv.y)) * vi;
    float switchCell = vhsHash(
      vec2(
        floor(vUv.x * size.x * 0.15 + (lineNoise - 0.5) * 18.0),
        floor(vUv.y * size.y * 0.5) + floor(vt * 32.0)
      )
    );
    float switchStatic = snPhase * smoothstep(0.32, 0.86, switchCell);
    vec3 switchChroma = mix(
      vec3(0.96, 0.26, 0.52),
      vec3(0.24, 0.92, 0.98),
      fract(lineNoise * 3.1 + vUv.x * 1.7)
    );

    // Sparse horizontal magnetic dropout dashes.
    float rowId = floor(vUv.y * size.y * 0.35);
    float tick = floor(vt * 18.0);
    float rowRand = vhsHash(vec2(rowId, tick * 1.37));
    float hasDrop = step(0.984 - 0.024 * vi, rowRand);
    float dropStart = vhsHash(vec2(rowId + 17.3, tick));
    float dropLen = 0.03 + 0.18 * vhsHash(vec2(rowId + 41.9, tick));
    float inDrop = step(dropStart, uvn.x) * step(uvn.x, dropStart + dropLen);
    float dropFade = smoothstep(dropStart, dropStart + dropLen * 0.25, uvn.x)
      * (1.0 - smoothstep(dropStart + dropLen * 0.65, dropStart + dropLen, uvn.x));
    float dropout = hasDrop * inDrop * dropFade * vi;

    // Rolling AC hum brightness beat, animated tape grain, and boosted scanlines.
    float acBeat = clamp(vhsNoise(vec2(0.0, vUv.y * 1.2 + vt * 0.35)) * 0.65 - 0.24, 0.0, 0.15) * vi;
    float grainSample = vhsHash(vUv * size + fract(vt) * vec2(127.1, 311.7)) - 0.5;
    float vhsScan = (0.5 + 0.5 * sin(vUv.y * size.y * PI)) * 0.10 * vi;

    vhsShade = creaseMask * 0.16 + snPhase * 0.18 + vhsScan + max(-grainSample, 0.0) * 0.16 * vi;
    vec3 snowTint = mix(vec3(0.92, 0.96, 1.0), tint, 0.22);
    vhsRadiance += snowTint * (creaseStatic * 0.38 + creaseStreak * 0.16);
    vhsRadiance += vec3(0.98, 0.28, 0.48) * creaseRed * 0.14 + vec3(0.24, 0.88, 0.98) * creaseCyan * 0.14;
    vhsRadiance += mix(snowTint, switchChroma, 0.55) * switchStatic * 0.42;
    vhsRadiance += mix(vec3(0.96, 0.98, 1.0), vec3(0.42, 0.94, 0.98), 0.25) * dropout * 0.46;
    vhsRadiance += mix(vec3(0.84, 0.92, 0.96), tint, 0.25) * acBeat * 0.34;
    vhsRadiance += snowTint * max(grainSample, 0.0) * 0.18 * vi;
  }

  // Composite the optical effects with straight alpha so dark text remains
  // selectable and the light at the glass rim survives power-off.
  float shade = (signalGlass ? .22 : .10) * vignette
    + power * ((signalGlass ? .048 : .014) * scan + (signalGlass ? .024 : .011) * noise)
    + vhsShade;
  vec3 radiance = vec3(highlight) + glare * mix(vec3(.86,.96,.98), tint, .12)
    + tint * noise * (signalGlass ? .011 : .006) * power
    + vec3(1.,.10,.13) * beaconWash + vec3(1.,.28,.26) * beaconEdge
    + vhsRadiance;
  float vhsPeak = max(vhsRadiance.r, max(vhsRadiance.g, vhsRadiance.b));
  float alpha = clamp(shade + glare + highlight + beacon + vhsPeak, .001, .94);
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
  const bulbOrigin = uniform("bulbOrigin");
  const lensMap = uniform("lensMap");
  const time = uniform("time");
  const power = uniform("power");
  const alert = uniform("alert");
  const alertPhase = uniform("alertPhase");
  const vhsIntensity = uniform("vhsIntensity");
  const vhsTime = uniform("vhsTime");
  const vhsCreaseNoise = uniform("vhsCreaseNoise");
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
      alertLevel: number,
      phase: number,
      color: [number, number, number],
      originX = signal ? 1.28 : 1.48,
      originY = signal ? -0.32 : -0.1,
      vhsLevel = 0,
      vhsClock = 0,
      vhsCrease = 0,
    ) {
      gl.uniform2f(bulbOrigin, originX, originY);
      gl.uniform1f(time, seconds);
      gl.uniform1f(power, powered ? 1 : 0);
      gl.uniform1f(alert, alertLevel);
      gl.uniform1f(alertPhase, phase);
      gl.uniform1f(vhsIntensity, vhsLevel);
      gl.uniform1f(vhsTime, vhsClock);
      gl.uniform1f(vhsCreaseNoise, vhsCrease);
      gl.uniform3fv(tint, color);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gl.deleteProgram(program);
    },
  };
}
