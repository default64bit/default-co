import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createCoffeeMugModel, MUG_CAMERA_DIRECTION } from "./coffeeMugModel";

describe("coffeeMugModel — procedural 3D coffee mug & rising steam", () => {
  it("builds a complete 3D ceramic mug with body, handle, coffee surface, crema, and rising steam", () => {
    const built = createCoffeeMugModel();

    expect(built.object.name).toBe("coffee-mug-root");
    expect(built.fitBounds).toBeInstanceOf(THREE.Box3);
    expect(built.update).toBeTypeOf("function");

    const body = built.object.getObjectByName("coffee-mug-body") as THREE.Mesh;
    const handle = built.object.getObjectByName("coffee-mug-handle") as THREE.Mesh;
    const coffee = built.object.getObjectByName("coffee-liquid") as THREE.Mesh;
    const crema = built.object.getObjectByName("coffee-crema") as THREE.Mesh;
    const steamGroup = built.object.getObjectByName("coffee-steam-group") as THREE.Group;

    expect(body).toBeInstanceOf(THREE.Mesh);
    expect(handle).toBeInstanceOf(THREE.Mesh);
    expect(coffee).toBeInstanceOf(THREE.Mesh);
    expect(crema).toBeInstanceOf(THREE.Mesh);
    expect(steamGroup).toBeInstanceOf(THREE.Group);

    // 3 volumetric tendrils + 6 rising vapor puffs
    expect(steamGroup.children.length).toBe(9);
  });

  it("produces outward-facing normals on the outer ceramic wall and inward-facing normals inside the hollow bowl", () => {
    const { object } = createCoffeeMugModel();
    const body = object.getObjectByName("coffee-mug-body") as THREE.Mesh;
    const pos = body.geometry.getAttribute("position");
    const norm = body.geometry.getAttribute("normal");

    let outerSampleCount = 0;
    let innerSampleCount = 0;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const radialDot = x * norm.getX(i) + z * norm.getZ(i);

      // Mid-height outer ceramic wall (r ~ 0.48..0.51)
      if (y > 0.3 && y < 0.95 && r > 0.47) {
        expect(radialDot).toBeGreaterThan(0);
        outerSampleCount += 1;
      }

      // Mid-height inner hollow wall (r ~ 0.40..0.43)
      if (y > 0.3 && y < 0.85 && r > 0.39 && r < 0.43) {
        expect(radialDot).toBeLessThan(0);
        innerSampleCount += 1;
      }
    }

    expect(outerSampleCount).toBeGreaterThan(20);
    expect(innerSampleCount).toBeGreaterThan(20);
  });

  it("animates steam tendrils and rising puffs smoothly over time and freezes cleanly under reduced motion", () => {
    const { object, update } = createCoffeeMugModel();
    const tendril = object.getObjectByName("steam-tendril-center") as THREE.Mesh;
    const puff = object.getObjectByName("steam-puff-0") as THREE.Mesh;
    const tendrilMat = tendril.material as THREE.ShaderMaterial;

    update?.(0, 0.016, false);
    const t0 = tendrilMat.uniforms.uTime.value as number;
    const y0 = puff.position.y;

    update?.(0.5, 0.016, false);
    const t1 = tendrilMat.uniforms.uTime.value as number;
    const y1 = puff.position.y;

    expect(t1).toBeGreaterThan(t0);
    expect(y1).not.toBe(y0);
    expect(y1).toBeGreaterThan(0.85);

    // Under reduced motion, steam locks to a steady non-zero pose regardless of elapsed time
    update?.(0.2, 0.016, true);
    const reducedTimeA = tendrilMat.uniforms.uTime.value as number;
    const reducedPuffYA = puff.position.y;

    update?.(4.7, 0.016, true);
    const reducedTimeB = tendrilMat.uniforms.uTime.value as number;
    const reducedPuffYB = puff.position.y;

    expect(reducedTimeA).toBe(reducedTimeB);
    expect(reducedPuffYA).toBe(reducedPuffYB);
  });

  it("positions the default camera slightly above the mug so the rim, coffee, handle, and rising steam are visible", () => {
    const [x, y, z] = MUG_CAMERA_DIRECTION;
    expect(y).toBeGreaterThan(0);
    expect(z).toBeGreaterThan(0);
    expect(Math.hypot(x, y, z)).toBeGreaterThan(0);
  });
});
