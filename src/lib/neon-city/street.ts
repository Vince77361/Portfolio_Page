import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { neonBox, signPanel, trim, type CityContext } from "./buildings";
import { ROAD_FRAG, ROAD_VERT } from "./shaders";
import { CROSS_HALF, CROSS_Z, Collector, NEON, ROAD_HALF, STREET_END, box, tint, type Part, type Rng } from "./shared";

// Everything at street level: the rain-soaked road that mirrors the city,
// lamps, sign gantries, the overpass with its monorail, and traffic.

const DECK_Y = 22;

/* ---------------------------------------------------------------- wet road */

export function createRoad(fogColor: THREE.Color, fogDensity: number) {
  const road = new Reflector(new THREE.PlaneGeometry(700, 640), {
    textureWidth: 512,
    textureHeight: 512,
    multisample: 0,
    shader: {
      name: "WetRoad",
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        uTime: { value: 0 },
        uRoadHalf: { value: ROAD_HALF },
        uCrossZ: { value: CROSS_Z },
        uCrossHalf: { value: CROSS_HALF },
        uFogColor: { value: fogColor },
        uFogDensity: { value: fogDensity },
      },
      vertexShader: ROAD_VERT,
      fragmentShader: ROAD_FRAG,
    },
  });
  road.rotation.x = -Math.PI / 2;
  road.position.z = -270;

  // Mipmaps let the shader blur the reflection where the asphalt is rough.
  const target = road.getRenderTarget();
  target.texture.generateMipmaps = true;
  target.texture.minFilter = THREE.LinearMipmapLinearFilter;

  return {
    object: road,
    uniforms: (road.material as THREE.ShaderMaterial).uniforms,
    setSize: (w: number, h: number) => target.setSize(Math.max(64, Math.round(w)), Math.max(64, Math.round(h))),
    dispose: () => road.dispose(),
  };
}

/* --------------------------------------------------------------- furniture */

export function addStreetFurniture(ctx: CityContext) {
  const clearOfJunction = (z: number) => Math.abs(z - CROSS_Z) > CROSS_HALF + 2;

  // street lamps
  for (let z = 12; z > STREET_END; z -= 22) {
    if (!clearOfJunction(z)) continue;
    for (const side of [1, -1]) {
      const x = side * (ROAD_HALF + 0.9);
      trim(ctx, box(0.2, 7.6, 0.2, x, 0, z));
      trim(ctx, box(2.2, 0.14, 0.2, x - side, 7.5, z));
      neonBox(ctx, 1.1, 0.1, 0.34, x - side * 1.6, 7.38, z, "#cdd6ff", 3.4);
    }
  }

  // overhead sign gantries
  const span = (ROAD_HALF + 1.6) * 2;
  for (const z of [-36, -214]) {
    trim(ctx, box(0.4, 9.7, 0.4, -span / 2, 0, z));
    trim(ctx, box(0.4, 9.7, 0.4, span / 2, 0, z));
    trim(ctx, box(span, 0.5, 0.5, 0, 9.2, z));
    neonBox(ctx, span, 0.08, 0.08, 0, 9.75, z, NEON.cyan);
    signPanel(ctx, "h", 1.7, -4.6, 8.1, z + 0.3, 0);
    signPanel(ctx, "h", 1.7, 4.6, 8.1, z + 0.3, 0);
  }

  // overpass carrying the monorail across the junction
  trim(ctx, box(460, 1.4, 6, 0, DECK_Y, CROSS_Z));
  trim(ctx, box(460, 0.9, 0.25, 0, DECK_Y + 1.4, CROSS_Z + 2.9));
  trim(ctx, box(460, 0.9, 0.25, 0, DECK_Y + 1.4, CROSS_Z - 2.9));
  neonBox(ctx, 460, 0.12, 0.12, 0, DECK_Y - 0.1, CROSS_Z + 2.7, NEON.cyan);
  neonBox(ctx, 460, 0.12, 0.12, 0, DECK_Y - 0.1, CROSS_Z - 2.7, NEON.cyan);
  neonBox(ctx, 460, 0.1, 0.1, 0, DECK_Y + 2.35, CROSS_Z + 2.9, NEON.violet, 2);
  for (const x of [-74, -42, -11.5, 11.5, 42, 74]) {
    trim(ctx, box(1.8, DECK_Y, 1.8, x, 0, CROSS_Z));
    neonBox(ctx, 1.95, 0.22, 1.95, x, 6, CROSS_Z, NEON.pink);
  }
}

/* ---------------------------------------------------------------- monorail */

export function createMonorail(trimMaterial: THREE.Material, neonMaterial: THREE.Material): Part {
  const col = new Collector();
  const carLength = 11;
  for (let i = 0; i < 4; i++) {
    const x = i * (carLength + 0.6);
    col.add("trim", box(carLength, 2.8, 2.6, x, 0, 0));
    col.add("neon", tint(box(carLength - 1.4, 0.9, 2.68, x, 1.35, 0), "#cfe0ff", 1.7));
    col.add("neon", tint(box(carLength, 0.12, 2.68, x, 0.45, 0), NEON.pink, 2.4));
  }
  col.add("neon", tint(box(0.1, 0.5, 1.6, 3 * (carLength + 0.6) + carLength / 2, 1, 0), NEON.white, 5));

  const train = new THREE.Group();
  const body = col.build("trim", trimMaterial);
  const lights = col.build("neon", neonMaterial);
  if (body) train.add(body);
  if (lights) train.add(lights);
  train.position.set(-280, DECK_Y + 1.4, CROSS_Z);

  return {
    object: train,
    update(time) {
      // one unhurried pass every 45 s
      train.position.x = -280 + ((time * 16) % 720);
    },
  };
}

/* ----------------------------------------------------------------- traffic */

export function createTraffic(rng: Rng, perDirection: number): Part {
  const group = new THREE.Group();
  const bodyGeo = mergeGeometries([box(1.9, 0.6, 4.4, 0, 0.3, 0), box(1.6, 0.5, 2.3, 0, 0.9, -0.2)])!;
  const headGeo = mergeGeometries([box(0.4, 0.16, 0.08, -0.6, 0.62, 2.2), box(0.4, 0.16, 0.08, 0.6, 0.62, 2.2)])!;
  const tailGeo = box(1.7, 0.1, 0.08, 0, 0.72, -2.2);

  const count = perDirection * 2;
  const bodies = new THREE.InstancedMesh(
    bodyGeo,
    new THREE.MeshStandardMaterial({ color: "#0d0c16", metalness: 0.85, roughness: 0.28 }),
    count
  );
  const heads = new THREE.InstancedMesh(
    headGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color("#e2e9ff").multiplyScalar(5) }),
    count
  );
  const tails = new THREE.InstancedMesh(
    tailGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff2450").multiplyScalar(3.5) }),
    count
  );
  for (const mesh of [bodies, heads, tails]) {
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  // Oncoming traffic keeps to the left of the picture, as on a Korean road.
  const length = 45 - STREET_END;
  const cars = Array.from({ length: count }, (_, i) => {
    const oncoming = i < perDirection;
    return {
      // oncoming cars keep to the far lane so none sweeps past the lens
      x: oncoming ? -6.8 : i % 2 === 0 ? 3 : 6.8,
      z: STREET_END + rng.next() * length,
      // one speed per lane, so cars never drive through each other
      speed: oncoming ? 10 : i % 2 === 0 ? -9 : -12,
    };
  });

  const dummy = new THREE.Object3D();
  return {
    object: group,
    update(_time, dt) {
      cars.forEach((car, i) => {
        car.z += car.speed * dt;
        if (car.z > 45) car.z -= length;
        if (car.z < STREET_END) car.z += length;
        dummy.position.set(car.x, 0, car.z);
        dummy.rotation.y = car.speed > 0 ? 0 : Math.PI;
        dummy.updateMatrix();
        bodies.setMatrixAt(i, dummy.matrix);
        heads.setMatrixAt(i, dummy.matrix);
        tails.setMatrixAt(i, dummy.matrix);
      });
      bodies.instanceMatrix.needsUpdate = true;
      heads.instanceMatrix.needsUpdate = true;
      tails.instanceMatrix.needsUpdate = true;
    },
  };
}
