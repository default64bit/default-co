import * as THREE from "three";

/**
 * Generates a high-contrast procedural studio reflection map so brushed metal
 * and polished chrome read authentically without external HDRI assets.
 */
export function createChromeEnvMap(): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Deep studio base with bright horizon contrast for chrome banding.
    const base = ctx.createLinearGradient(0, 0, 0, height);
    base.addColorStop(0.0, "#dce3ec");
    base.addColorStop(0.14, "#eef3f8");
    base.addColorStop(0.28, "#4c525c");
    base.addColorStop(0.42, "#15171b");
    base.addColorStop(0.49, "#c4ccd6");
    base.addColorStop(0.55, "#f4f7fb");
    base.addColorStop(0.62, "#24272d");
    base.addColorStop(0.78, "#0e1013");
    base.addColorStop(0.92, "#353940");
    base.addColorStop(1.0, "#191b1f");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);

    // Overhead studio softbox strips for crisp vertical chrome highlights.
    const strips = [
      { x: 48, y: 18, w: 72, h: 175, a: 0.92 },
      { x: 182, y: 12, w: 40, h: 210, a: 0.72 },
      { x: 274, y: 24, w: 94, h: 155, a: 0.96 },
      { x: 416, y: 16, w: 48, h: 196, a: 0.8 },
    ];
    for (const s of strips) {
      const grad = ctx.createLinearGradient(s.x, s.y, s.x + s.w, s.y);
      grad.addColorStop(0, "rgba(255,255,255,0)");
      grad.addColorStop(0.22, `rgba(248,252,255,${s.a})`);
      grad.addColorStop(0.5, `rgba(255,255,255,${Math.min(1, s.a + 0.06)})`);
      grad.addColorStop(0.78, `rgba(232,240,248,${s.a * 0.88})`);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(s.x, s.y, s.w, s.h);
    }

    // Dark studio negative-fill flags to sharpen specular transitions on cylinders.
    const flags = [
      { x: 126, w: 42 },
      { x: 230, w: 34 },
      { x: 374, w: 34 },
    ];
    for (const f of flags) {
      const grad = ctx.createLinearGradient(f.x, 0, f.x + f.w, 0);
      grad.addColorStop(0, "rgba(8,10,13,0)");
      grad.addColorStop(0.35, "rgba(6,8,10,0.88)");
      grad.addColorStop(0.65, "rgba(6,8,10,0.88)");
      grad.addColorStop(1, "rgba(8,10,13,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(f.x, 0, f.w, height);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

// Radii and axial distances of turned parts in console units.
function latheZ(profile: [number, number][]) {
  const geo = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), 64);
  return geo.rotateX(Math.PI / 2);
}

export function createToggleCollarGeometry() {
  return latheZ([
    [20, 0], [20, 1], [19.4, 1.8], [18.8, 2], [16.4, 2],
    [16, 1.6], [15.8, 1.6], [15.6, 2.4], [15.1, 5.1],
    [14.2, 6.5], [13.3, 7], [11.8, 7], [11.1, 6.4], [10.8, 5.2], [10.8, 0],
  ]);
}

export function createToggleBatGeometry() {
  const ball: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const a = -Math.PI / 2 + i * (Math.PI - 0.37) / 24;
    ball.push([10.3 * Math.cos(a), 10.3 * Math.sin(a)]);
  }
  // Narrow stem, turned shoulder, satin sleeve and a countersunk enamel insert.
  return latheZ([
    ...ball, [3.6, 10.4], [3.6, 14], [3.9, 14.6], [6.4, 14.6],
    [7.2, 15.1], [7.6, 16], [7.6, 17], [7.6, 39], [7.6, 40],
    [7.25, 40.75], [6.5, 41.1], [5.8, 41.1], [4.6, 41.1],
    [4.1, 40.7], [4.1, 40.3], [0, 40.3],
  ]);
}

// The dark metal reflects long studio strips. Widen them on the bead-blasted
// grip and leave sharp highlights on the pivot, even at small screen sizes.
export function createBlackMetalMaterial(grip: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: { uLever: { value: grip }, uAlert: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vPosition;
      void main() {
        vPosition = position;
        vNormalView = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vPosition;
      uniform bool uLever;
      uniform float uAlert;

      float strip(vec2 p, vec2 size) {
        vec2 d = p / size;
        return exp(-dot(d,d));
      }

      void main() {
        vec3 n = normalize(vNormalView);
        float sleeve = uLever ? smoothstep(14.5, 16., vPosition.z) : 0.;
        float roughness = uLever ? mix(1., 1.65, sleeve) : 1.45;
        vec2 p = n.xy;
        // A tall softbox on the right, a smaller bounced light on the left.
        float key = strip(p - vec2(.52,.38), vec2(.13,.33) * roughness);
        float fill = strip(p - vec2(-.49,.22), vec2(.22,.15) * roughness);
        float rim = strip(p - vec2(.87,.08), vec2(.07,.49));
        float shine = (key + .82 * fill + .55 * rim) / pow(roughness, 2.6);
        // The narrow grazing line survives on the unlit side of the lever.
        shine += sleeve * .21 * strip(vec2(abs(n.x)-.8,0.), vec2(.09,1.));
        float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5;
        float base = .043 + .043 * n.y + .025 * sleeve + grain * (.02 + .04 * sleeve);
        vec3 color = vec3(.91,.96,1.) * (base + shine);
        color += uAlert * vec3(.46,.034,.02) * strip(p - vec2(-.14,.77), vec2(.46,.2));
        gl_FragColor = vec4(color, 1.);
      }
    `,
  });
}

/**
 * Generates perimeter points (counter-clockwise in XY) of a rounded rectangle
 * centered at (cx, cy).
 */
function sampleRoundedRectLoop(
  width: number,
  height: number,
  radius: number,
  cx: number,
  cy: number,
  segmentsPerCorner = 10,
): Array<[number, number]> {
  const hw = Math.max(0.5, width / 2);
  const hh = Math.max(0.5, height / 2);
  const r = Math.max(0.25, Math.min(radius, hw - 0.1, hh - 0.1));
  const corners: Array<[number, number, number, number]> = [
    [cx + hw - r, cy + hh - r, 0, Math.PI / 2],
    [cx - hw + r, cy + hh - r, Math.PI / 2, Math.PI],
    [cx - hw + r, cy - hh + r, Math.PI, Math.PI * 1.5],
    [cx + hw - r, cy - hh + r, Math.PI * 1.5, Math.PI * 2],
  ];
  const pts: Array<[number, number]> = [];
  for (const [ox, oy, a0, a1] of corners) {
    for (let i = 0; i <= segmentsPerCorner; i++) {
      const a = a0 + ((a1 - a0) * i) / segmentsPerCorner;
      pts.push([ox + Math.cos(a) * r, oy + Math.sin(a) * r]);
    }
  }
  return pts;
}

/**
 * True 3D hollow molded rounded-rectangle glass hood geometry (like the reference cover).
 * Hinge edge sits at local y = 0, z = 0; hood extends downward to y = -height
 * and forward to z = depth, with visible wall thickness, rounded corners,
 * rounded top shoulder bevel, and polished open bottom lip.
 */
export function createGlassHoodGeometry(
  width: number,
  height: number,
  depth: number,
  cornerRadius: number,
  wall = 2.6,
): THREE.BufferGeometry {
  const cy = -height / 2;
  const bevel = Math.min(5.0, depth * 0.2, cornerRadius * 0.45);
  const innerBevel = Math.max(1.2, bevel - wall * 0.55);
  const lipBevel = Math.min(0.9, wall * 0.32);
  const draft = 0.7; // Slight real-world acrylic mold draft toward open bottom.

  // Cross-section rings from outer top plateau -> outer shoulder -> outer wall
  // -> bottom polished rim -> inner wall -> inner ceiling fillet.
  const rings: Array<{ inset: number; z: number }> = [
    { inset: bevel + 0.5, z: depth },
    { inset: bevel * 0.62, z: depth - bevel * 0.08 },
    { inset: bevel * 0.24, z: depth - bevel * 0.36 },
    { inset: 0.02, z: depth - bevel * 0.78 },
    { inset: -draft * 0.1, z: depth - bevel },
    { inset: -draft, z: lipBevel },
    { inset: -draft + lipBevel * 0.8, z: 0.0 },
    { inset: wall - lipBevel * 0.8, z: 0.0 },
    { inset: wall, z: lipBevel },
    { inset: wall, z: depth - wall - innerBevel },
    { inset: wall + innerBevel * 0.35, z: depth - wall - innerBevel * 0.35 },
    { inset: wall + innerBevel, z: depth - wall },
  ];

  const segmentsPerCorner = 10;
  const ringLoops = rings.map(({ inset }) =>
    sampleRoundedRectLoop(
      width - 2 * inset,
      height - 2 * inset,
      Math.max(1.2, cornerRadius - inset),
      0,
      cy,
      segmentsPerCorner,
    ),
  );
  const ringLen = ringLoops[0].length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const z = rings[rIdx].z;
    const loop = ringLoops[rIdx];
    for (let i = 0; i < ringLen; i++) {
      const [px, py] = loop[i];
      // Shallow draw angle on the side walls leaves a visible return
      // along the bottom and left edges in the front-on console view.
      const rise = z / depth;
      positions.push(px * (1 - 0.075 * rise) + 1.4 * rise, py * (1 - 0.048 * rise), z);
      uvs.push(px / width + 0.5, (py - cy) / height + 0.5);
    }
  }

  for (let rIdx = 0; rIdx < rings.length - 1; rIdx++) {
    const rowA = rIdx * ringLen;
    const rowB = (rIdx + 1) * ringLen;
    for (let i = 0; i < ringLen; i++) {
      const next = (i + 1) % ringLen;
      const a = rowA + i;
      const b = rowA + next;
      const c = rowB + i;
      const d = rowB + next;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Flat outer top window cap (outward normal +Z).
  const outerCenterIdx = positions.length / 3;
  positions.push(0, cy, depth);
  uvs.push(0.5, 0.5);
  for (let i = 0; i < ringLen; i++) {
    const next = (i + 1) % ringLen;
    indices.push(outerCenterIdx, i, next);
  }

  // Flat inner ceiling cap (inward normal -Z).
  const innerRow = (rings.length - 1) * ringLen;
  const innerCenterIdx = positions.length / 3;
  positions.push(0, cy, depth - wall);
  uvs.push(0.5, 0.5);
  for (let i = 0; i < ringLen; i++) {
    const next = (i + 1) % ringLen;
    indices.push(innerCenterIdx, innerRow + next, innerRow + i);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // Area-weighted caps would flatten the shoulder along the long edges and
  // produce diagonal highlights at the corners. Use the profile tangents.
  const normals = geometry.getAttribute("normal");
  const vertices = geometry.getAttribute("position");
  const at = (index: number) => new THREE.Vector3().fromBufferAttribute(vertices, index);
  for (let row = 0; row < rings.length; row++) {
    for (let i = 0; i < ringLen; i++) {
      const index = row * ringLen + i;
      if (row === 0 || row === rings.length - 1) {
        normals.setXYZ(index, 0, 0, row === 0 ? 1 : -1);
        continue;
      }
      const center = at(index);
      const along = at(row * ringLen + (i + 1) % ringLen).sub(center).normalize()
        .sub(at(row * ringLen + (i + ringLen - 1) % ringLen).sub(center).normalize());
      const across = at(index + ringLen).sub(center).normalize()
        .sub(at(index - ringLen).sub(center).normalize());
      const normal = across.cross(along).normalize();
      normals.setXYZ(index, normal.x, normal.y, normal.z);
    }
  }
  return geometry;
}

const safetyGlassVertexShader = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vWear;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    // Keep wear on the exterior window, clear of the polished rim and inner wall.
    vWear = vec3(position.xy, smoothstep(.65,.98,normal.z));
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const safetyGlassFragmentShader = /* glsl */ `
  uniform float uAlert;
  uniform float uPhase;
  uniform float uOpenness;
  uniform float uPass;
  uniform float uFrost;
  uniform float uScratch;
  uniform sampler2D uBackdrop;
  uniform vec2 uOrigin;
  uniform float uPixelScale;
  uniform vec3 uBulbWorldPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vWear;
  varying vec2 vUv;

  float band(float distance, float width) {
    float x = distance / width;
    return exp(-x*x);
  }

  // Taper each hairline and filter its width as the lid turns edge-on.
  float scuff(vec2 a, vec2 b) {
    vec2 axis = normalize(b-a);
    float t = dot(vUv-a,axis) / length(b-a);
    float d = dot(vUv-a,vec2(-axis.y,axis.x)) + .005*t*(1.-t);
    float width = max(.004, .75*fwidth(d));
    return band(d,width) * (.004/width) * max(0.,4.*t*(1.-t));
  }

  // Integrate a small disc of rays around the refracted view. The samples
  // rotate with the grain to avoid a repeated pattern along bright edges.
  vec3 diffuseView(vec2 offset, float radius, float grain) {
    vec2 texel = 1. / vec2(textureSize(uBackdrop,0));
    vec2 center = gl_FragCoord.xy - uOrigin + offset * uPixelScale;
    vec2 ray = vec2(cos(6.28*grain),sin(6.28*grain));
    vec3 sum = vec3(0.);
    for (int i = 0; i < 16; ++i) {
      float r = sqrt((float(i)+.5)/16.) * radius * uPixelScale;
      sum += texture2D(uBackdrop,(center + r*ray)*texel).rgb;
      ray = mat2(-.7374,.6755,-.6755,-.7374) * ray;
    }
    return sum / 16.;
  }

  void main() {
    // Three reverses winding for BackSide materials. Orient both interfaces
    // towards the orthographic camera before calculating Fresnel.
    vec3 n = normalize(vWorldNormal);
    if (n.z < 0.) n = -n;
    vec3 view = vec3(0.,0.,1.);
    vec3 r = reflect(-view,n);
    float grazing = 1. - n.z;
    float fresnel = .04 + .96 * pow(grazing,5.);
    float edge = smoothstep(.08,.55,grazing);
    float wall = smoothstep(.72,.96,grazing);
    float face = 1. - smoothstep(.015,.18,grazing);
    // The projected studio window slides across the lid as it swings up.
    float windowY = vUv.y - .38 * vUv.x - .62 + .79 * uOpenness;
    float window = (.21 * band(windowY,.12) + .115 * band(windowY-.095,.018)
      + .092 * band(windowY+.61,.07)) * face;
    // Keep alternating clear and dark bands inside the polished edge.
    float key = band(r.y - .8,.19) * (1. - smoothstep(-.6,.3,r.x));
    float side = band(r.x + .86,.16) * (.23 + .66 * vUv.y) * (1.-.56*uOpenness);
    float bounce = band(r.y + .91,.14) * (.2 + .8 * vUv.x);
    float rim = band(grazing - .46,.14) * (.19 + .56 * abs(n.y));
    float glint = min(1.,key + side + bounce + rim);
    float rail = wall * (.16 + .34 * band(vUv.y - .76,.24) + .36 * band(vUv.x-.63,.22));
    float internal = band(grazing - .76,.18);
    float reflected = window + .83 * glint + .18 * fresnel + rail * (1. - uOpenness);
    vec3 toBulb = uBulbWorldPos - vWorldPos;
    vec3 light = normalize(toBulb);
    float sweep = .3 + .7 * pow(max(0.,cos(uPhase)),2.);
    float flash = pow(max(0.,dot(n,normalize(view + light))),32.);
    float red = uAlert * sweep * (.14 * edge + .7 * flash + .05 * wall);
    vec3 color = mix(vec3(.026,.031,.038),vec3(.96,.985,1.),
      clamp(.14 * face + reflected * 1.55 - internal * .45,0.,1.));
    color += red * vec3(1.,.08,.04);
    float alpha = .026 + reflected + .53 * internal + .28 * wall + .65 * red;
    // When raised, the camera sees the window almost edge-on, with two
    // overlapping side walls. Keep the switch legend visible through them.
    alpha *= 1. - .55 * uOpenness * edge * (1.-glint);

    // Fine, stationary grain scatters the studio light. A few shallow marks
    // catch more of it near the lifting edge and across the upper reflection.
    vec2 cell = floor(vWear.xy * 1.6);
    vec3 hash = fract(cell.xyx * vec3(.1031,.1030,.0973));
    hash += dot(hash,hash.yzx + 33.33);
    float grain = fract((hash.x+hash.y)*hash.z) - .5;
    float detail = 1. - smoothstep(.8,2.4,length(fwidth(vWear.xy)));
    float frost = uFrost * (1. + 1.15*grain*detail);
    float upper = scuff(vec2(.15,.63),vec2(.48,.75))
      + .55 * scuff(vec2(.19,.61),vec2(.34,.67))
      + .65 * scuff(vec2(.32,.47),vec2(.65,.57));
    float lower = .8 * scuff(vec2(.63,.13),vec2(.85,.24))
      + .75 * scuff(vec2(.42,.34),vec2(.76,.27));
    float marks = upper + lower;
    float scatter = vWear.z * (frost + uScratch * marks * (.65 + 2.*window));
    float film = scatter * max(0.,1.-alpha);
    color = (color * alpha + vec3(.87,.89,.91) * film) / (alpha + film);
    alpha += film;
    alpha = min(.94,alpha) * mix(.38,1.,uPass);
    float transmission = vWear.z * uPass * (1.-smoothstep(.64,.85,uOpenness));
    if (transmission > .001) {
      // Hairlines across the pivot and grip split the reflection locally.
      vec2 bend = vec2(-.7,.7)*upper + vec2(.45,1.)*lower;
      float roughness = (.75 + 3.*uFrost) * (1. + .45*grain*detail);
      vec3 blurred = diffuseView(6.*uScratch*bend, 3.2*roughness + 2.*marks, grain);
      float through = (1.-alpha) * transmission;
      color = (color*alpha + blurred*through) / (alpha + through);
      alpha += through;
    }
    gl_FragColor = vec4(color,alpha);
  }
`;

export function createSafetyCoverGlassMaterial(pass: 0 | 1): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: pass === 0 ? THREE.BackSide : THREE.FrontSide,
    uniforms: {
      uAlert: { value: 0 },
      uPhase: { value: 0 },
      uOpenness: { value: 0 },
      uPass: { value: pass },
      uFrost: { value: 0.085 },
      uScratch: { value: 0.34 },
      uBackdrop: { value: null },
      uOrigin: { value: new THREE.Vector2() },
      uPixelScale: { value: 1 },
      uBulbWorldPos: { value: new THREE.Vector3() },
    },
    vertexShader: safetyGlassVertexShader,
    fragmentShader: safetyGlassFragmentShader,
  });
  if (pass === 1) attachCoverBackdrop(material);
  return material;
}

// Capture the switch after its shadow and the inner glass have drawn. Only the
// outer pane reads this patch, and a raised cover needs no framebuffer copy.
function attachCoverBackdrop(material: THREE.ShaderMaterial) {
  const size = new THREE.Vector2();
  const center = new THREE.Vector3();
  const extent = new THREE.Vector3();
  const uniforms = material.uniforms;
  let patch: THREE.FramebufferTexture | undefined;
  material.onBeforeRender = (renderer, _scene, camera, geometry, object) => {
    if (uniforms.uOpenness.value >= 0.85) return;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    box.getSize(extent);
    box.getCenter(center).setZ(box.max.z).applyMatrix4(object.matrixWorld).project(camera);
    renderer.getDrawingBufferSize(size);
    const scale = size.x * camera.projectionMatrix.elements[0] / 2;
    // Keep a margin for the sampling disc. Use the full closed height so
    // the same allocation serves every angle of the hinge.
    const width = Math.min(size.x, Math.ceil((extent.x + 16) * scale));
    const height = Math.min(size.y, Math.ceil((extent.y + 16) * scale));
    if (!patch || patch.image.width !== width || patch.image.height !== height) {
      patch?.dispose();
      patch = new THREE.FramebufferTexture(width, height);
      patch.minFilter = patch.magFilter = THREE.LinearFilter;
      uniforms.uBackdrop.value = patch;
    }
    const origin: THREE.Vector2 = uniforms.uOrigin.value;
    origin.set(
      THREE.MathUtils.clamp(Math.round(((center.x + 1) * size.x - width) / 2), 0, size.x - width),
      THREE.MathUtils.clamp(Math.round(((center.y + 1) * size.y - height) / 2), 0, size.y - height),
    );
    // Scale scattering with the shorter side of the glass on either layout.
    uniforms.uPixelScale.value = scale * Math.min(extent.x, extent.y) / 66;
    renderer.copyFramebufferToTexture(patch, origin);
  };
  material.addEventListener("dispose", () => patch?.dispose());
}

/**
 * Classic industrial beacon dome profile (slightly tapered cylinder + hemispherical dome).
 * Base sits at local y = 0, top reaches y = 36.
 */
export function createBeaconDomeGeometry(): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [
    new THREE.Vector2(15.2, 0.0),
    new THREE.Vector2(15.4, 2.2),
    new THREE.Vector2(15.0, 12.0),
    new THREE.Vector2(14.3, 21.0),
  ];
  const domeCenterY = 21.0;
  const domeR = 14.3;
  for (let i = 1; i <= 16; i++) {
    const theta = (i / 16) * (Math.PI / 2);
    const r = Math.max(0.001, domeR * Math.cos(theta));
    const y = domeCenterY + domeR * Math.sin(theta);
    points.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(points, 48);
  geo.computeVertexNormals();
  return geo;
}

const beaconDomeVertexShader = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const beaconDomeFragmentShader = /* glsl */ `
  uniform float uPhase;
  uniform float uActive;
  varying vec3 vNormalWorld;
  varying vec3 vLocalPos;

  float bell(float x) { return exp(-x*x); }

  void main() {
    vec3 n = normalize(vNormalWorld);
    float y = vLocalPos.y;
    float azimuth = atan(vLocalPos.x,vLocalPos.z);
    float ribs = smoothstep(1.,5.,y) * (1.-smoothstep(20.,27.,y));
    float flute = sin(azimuth * 32.) * ribs;
    float ridges = .5 + .5 * cos(y * 2.4);
    // Light seen through the rotating reflector and the lens's inner prisms.
    float angle = azimuth + .039 * flute - uPhase;
    float sweep = pow(max(0.,cos(angle)),5.);
    float flash = pow(max(0.,cos(uPhase)),6.);
    float height = (y - 17.5) / 12.;
    float pool = bell(height) * (.22 + .86 * sweep + .48 * flash);
    float filament = bell(height * 3.) * bell((vLocalPos.x - 6.*sin(uPhase)) / 3.8);
    float edge = pow(1.-max(0.,n.z),1.6);
    float prism = (.08 * flute + .13 * ridges * ribs) * (.3 + sweep);
    vec3 ruby = mix(vec3(.39,.012,.024),vec3(.11,.004,.012),edge);
    ruby += vec3(.91,.095,.028) * uActive * (pool + prism + .16);
    ruby += vec3(.62,.44,.17) * uActive * (pool * sweep * .68 + filament * (.28 + flash));
    ruby *= (.28 + .72 * smoothstep(.5,5.,y)) * (1. - .55 * edge);
    // Stationary studio reflections on the smooth outer shell.
    float tall = bell((n.x+.62)*9.) * bell((y-20.)/12.);
    float rim = bell((n.x-.84)*15.) * bell((y-16.)/15.);
    float crown = bell((n.x+.36)*4.) * bell((n.y-.7)*7.);
    float lip = bell((y-2.)/.6) * (.4 + .6*n.z);
    ruby += vec3(1.,.88,.82) * (.58*tall + .34*rim + .92*crown + .24*lip);
    gl_FragColor = vec4(ruby,1.);
  }
`;

export function createBeaconDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPhase: { value: 0 },
      uActive: { value: 0 },
    },
    vertexShader: beaconDomeVertexShader,
    fragmentShader: beaconDomeFragmentShader,
  });
}

const beaconHaloVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const beaconHaloFragmentShader = /* glsl */ `
  uniform float uPhase;
  uniform float uActive;
  varying vec2 vUv;

  void main() {
    float r = length(vUv);
    float front = pow(max(0.,cos(uPhase)),6.);
    float side = sin(uPhase);
    vec2 delta = vUv - vec2(.15 * side,0.);
    float bloom = exp(-12. * dot(delta,delta));
    float spill = exp(-4.2*r*r);
    float beam = exp(-abs(vUv.y)*13.) * max(0.,side*vUv.x) * spill;
    float fade = 1. - smoothstep(.65,1.,r);
    float intensity = uActive * fade * ((.29 + .48*front) * bloom + .15*spill + .78*beam);
    gl_FragColor = vec4(vec3(1.,.055 + .12*front,.022) * intensity,intensity);
  }
`;

export function createBeaconHaloMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    // The shader supplies premultiplied color for the transparent canvas.
    premultipliedAlpha: true,
    uniforms: {
      uPhase: { value: 0 },
      uActive: { value: 0 },
    },
    vertexShader: beaconHaloVertexShader,
    fragmentShader: beaconHaloFragmentShader,
  });
}
