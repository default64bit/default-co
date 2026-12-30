import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { beaconDeployment, alertBeaconPhase, alertBulbAnchor, bulbOriginInRect } from "./alertBeacon";
import { hardwareLayout } from "./hardwareLayout";
import {
  createBeaconDomeGeometry,
  createBeaconDomeMaterial,
  createBeaconHaloMaterial,
  createGlassHoodGeometry,
  createSafetyCoverGlassMaterial,
  createToggleBatGeometry,
  createToggleCollarGeometry,
} from "./powerShaders";

function expectValidGeometry(geo: THREE.BufferGeometry) {
  const pos = geo.getAttribute("position");
  const norm = geo.getAttribute("normal");
  expect(pos.count).toBeGreaterThan(20);
  expect(norm.count).toBe(pos.count);
  expect(geo.getIndex()).not.toBeNull();
  for (let i = 0; i < pos.count; i++) {
    expect(Number.isFinite(pos.getX(i))).toBe(true);
    expect(Number.isFinite(pos.getY(i))).toBe(true);
    expect(Number.isFinite(pos.getZ(i))).toBe(true);
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);
    expect(Number.isFinite(nx) && Number.isFinite(ny) && Number.isFinite(nz)).toBe(true);
  }
}

describe("alertBeacon math & single pop-up bulb anchoring", () => {
  it("positions the pop-up alert bulb above the top edge centered over the power switch on desktop and mobile", () => {
    for (const [mobile, extra] of [
      [false, 0],
      [false, 320],
      [true, 0],
    ] as const) {
      const layout = hardwareLayout(mobile, extra);
      const [bx, by] = alertBulbAnchor(layout.controls.rocker, mobile);
      const [rx, , rw] = layout.controls.rocker;
      expect(bx).toBeCloseTo(rx + rw / 2);
      expect(by).toBeLessThan(0);

      // Single bulb sits above the top edge for both CRT Screen and Signal Monitor.
      const [termU, termV] = bulbOriginInRect(layout.screen, [bx, by]);
      const [sigU, sigV] = bulbOriginInRect(layout.signal, [bx, by]);
      expect(termV).toBeLessThan(0);
      expect(sigV).toBeLessThan(0);
      if (!mobile) {
        expect(termU).toBeGreaterThan(1);
        expect(sigU).toBeGreaterThan(1);
      } else {
        expect(termU).toBeGreaterThan(0.5);
        expect(sigU).toBeGreaterThan(1);
      }
    }
  });

  it("raises solid glass before the filament warms, and seats the lamp at full brightness", () => {
    expect(beaconDeployment(0)).toEqual({ lift: -48, light: 0 });
    expect(beaconDeployment(0.2).lift).toBeGreaterThan(-48);
    expect(beaconDeployment(0.2).light).toBe(0);
    const halfway = beaconDeployment(0.5);
    expect(halfway.lift).toBeCloseTo(-24);
    expect(halfway.light).toBeGreaterThan(0);
    expect(halfway.light).toBeLessThan(1);
    expect(beaconDeployment(1)).toEqual({ lift: 0, light: 1 });
  });

  it("advances shared alert beacon rotation monotonically with time", () => {
    expect(alertBeaconPhase(1000)).toBeGreaterThan(alertBeaconPhase(0));
    expect(alertBeaconPhase(2000)).toBeCloseTo(alertBeaconPhase(1000) * 2);
  });
});

describe("PowerAssembly procedural geometries & custom shaders", () => {
  it("builds valid non-degenerate 3D geometries for the toggle switch, glass hood, and beacon dome", () => {
    const collar = createToggleCollarGeometry();
    const bat = createToggleBatGeometry();
    const hood = createGlassHoodGeometry(60, 128, 40, 13.5, 2.8);
    const dome = createBeaconDomeGeometry();

    expectValidGeometry(collar);
    expectValidGeometry(bat);
    expectValidGeometry(hood);
    expectValidGeometry(dome);

    // Glass hood extends downward from its top hinge (with 0.7 mold draft flare at the base) and forward along +Z.
    hood.computeBoundingBox();
    expect(hood.boundingBox!.max.y).toBeCloseTo(0.7, 2);
    expect(hood.boundingBox!.min.y).toBeLessThan(-120);
    expect(hood.boundingBox!.min.z).toBeCloseTo(0, 3);
    expect(hood.boundingBox!.max.z).toBeCloseTo(40, 3);

    // Toggle bat extends cleanly forward along +Z from its spherical pivot.
    bat.computeBoundingBox();
    expect(bat.boundingBox!.max.z).toBeGreaterThan(35);

    collar.dispose();
    bat.dispose();
    hood.dispose();
    dome.dispose();
  });

  it("turns a flat-ended grip with a recessed seat for the red insert", () => {
    const bat = createToggleBatGeometry();
    const profile = bat.parameters.points;
    const lip = profile.findLast((point) => point.x > 6);
    expect(lip).toBeDefined();
    expect(lip!.y).toBeGreaterThan(38);
    expect(profile.at(-1)!.y).toBeLessThan(lip!.y);
    bat.dispose();
  });

  it("samples just the pixels behind the lowered window and releases the copy on disposal", () => {
    const hood = createGlassHoodGeometry(64, 130, 44, 14, 1.9);
    const camera = new THREE.OrthographicCamera(-400, 400, 300, -300);
    const front = createSafetyCoverGlassMaterial(1);
    const mesh = new THREE.Mesh(hood, front);
    mesh.position.y = 65;
    mesh.updateMatrixWorld();
    const copies: THREE.FramebufferTexture[] = [];
    const renderer = {
      getDrawingBufferSize: (size: THREE.Vector2) => size.set(1600, 1200),
      copyFramebufferToTexture(texture: THREE.FramebufferTexture, origin: THREE.Vector2) {
        expect(origin.x).toBeGreaterThanOrEqual(0);
        expect(origin.y).toBeGreaterThanOrEqual(0);
        expect(origin.x + texture.image.width).toBeLessThanOrEqual(1600);
        expect(origin.y + texture.image.height).toBeLessThanOrEqual(1200);
        copies.push(texture);
      },
    } as THREE.WebGLRenderer;
    const draw = () => front.onBeforeRender(renderer, new THREE.Scene(), camera, hood, mesh, new THREE.Group());
    draw();
    expect(copies).toHaveLength(1);
    expect(copies[0].image.width).toBeGreaterThanOrEqual(128);
    expect(copies[0].image.width).toBeLessThan(180);
    expect(copies[0].image.height).toBeGreaterThanOrEqual(260);
    mesh.position.x = 367;
    mesh.updateMatrixWorld();
    draw();
    expect(copies[1]).toBe(copies[0]);
    front.uniforms.uOpenness.value = 1;
    draw();
    expect(copies).toHaveLength(2);
    let disposed = false;
    copies[0].addEventListener("dispose", () => { disposed = true; });
    front.dispose();
    expect(disposed).toBe(true);
    hood.dispose();
  });

  it("configures two-pass glass cover and alert beacon shaders with expected uniforms", () => {
    const back = createSafetyCoverGlassMaterial(0);
    const front = createSafetyCoverGlassMaterial(1);
    const dome = createBeaconDomeMaterial();
    const halo = createBeaconHaloMaterial();

    expect(back.side).toBe(THREE.BackSide);
    expect(front.side).toBe(THREE.FrontSide);
    expect(back.uniforms.uPass.value).toBe(0);
    expect(front.uniforms.uPass.value).toBe(1);
    // Both passes see the exterior as the lid rotates past vertical.
    for (const mat of [front, back]) {
      expect(mat.uniforms.uFrost.value).toBeGreaterThan(0.05);
      expect(mat.uniforms.uScratch.value).toBeGreaterThan(0.2);
    }
    expect(front.uniforms.uBulbWorldPos.value).toBeInstanceOf(THREE.Vector3);
    expect(dome.uniforms.uPhase.value).toBe(0);
    expect(halo.blending).toBe(THREE.AdditiveBlending);

    back.dispose();
    front.dispose();
    dome.dispose();
    halo.dispose();
  });
});
