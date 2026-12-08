import * as THREE from "three";
import { BEAM_FRAG, BEAM_VERT, FAR_FRAG, FAR_VERT, SKY_FRAG, SKY_VERT } from "./shaders";
import { NEON, STREET_END, type Part, type Rng } from "./shared";

// Everything above the rooftops: sky dome, the distant skyline, searchlights,
// flying traffic, rain, light haze and the hovering data core.

const color = (hex: string) => new THREE.Color(hex);

/* --------------------------------------------------------------------- sky */

export function createSky(horizon: THREE.Color, glowBoost = 1): Part {
  const material = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms: {
      uHorizon: { value: horizon },
      uMid: { value: color("#0d0828") },
      uTop: { value: color("#03030b") },
      uGlow: { value: color("#7a26c8").multiplyScalar(0.2 * glowBoost) },
      uTime: { value: 0 },
    },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), material);
  return {
    object: mesh,
    update(time) {
      material.uniforms.uTime.value = time;
    },
  };
}

/* ------------------------------------------------------------- far skyline */

export function createFarSkyline(rng: Rng, count: number): Part {
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const material = new THREE.ShaderMaterial({
    vertexShader: FAR_VERT,
    fragmentShader: FAR_FRAG,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uBody: { value: color("#090720") },
        uWin1: { value: color(NEON.violet) },
        uWin2: { value: color(NEON.blue) },
        uWin3: { value: color(NEON.cyan) },
        uRim: { value: color("#c98fff") },
      },
    ]),
  });
  const mesh = new THREE.InstancedMesh(geo, material, count);
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    // a ring of towers around and beyond the detailed district
    const beyond = rng.chance(0.4);
    dummy.position.set(
      beyond ? rng.range(-420, 420) : side * rng.range(130, 420),
      0,
      beyond ? rng.range(STREET_END - 420, STREET_END - 150) : rng.range(STREET_END - 150, 40)
    );
    dummy.scale.set(rng.range(18, 44), rng.range(70, 280), rng.range(18, 44));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return {
    object: mesh,
    update(time) {
      material.uniforms.uTime.value = time;
    },
  };
}

/* ------------------------------------------------------------ searchlights */

export function createBeams(): Part {
  const group = new THREE.Group();
  const geo = new THREE.CylinderGeometry(22, 0.6, 300, 20, 1, true).translate(0, 150, 0);
  const spots: [x: number, y: number, z: number, hex: string][] = [
    [-78, 120, -190, NEON.violet],
    [92, 140, -250, NEON.cyan],
    [-36, 150, STREET_END - 40, NEON.pink],
    [44, 150, STREET_END - 40, NEON.blue],
  ];
  const beams = spots.map(([x, y, z, hex], i) => {
    const mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: BEAM_VERT,
        fragmentShader: BEAM_FRAG,
        uniforms: { uColor: { value: color(hex).multiplyScalar(0.1) } },
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      })
    );
    mesh.position.set(x, y, z);
    group.add(mesh);
    return { mesh, phase: i * 1.7 };
  });
  return {
    object: group,
    update(time) {
      for (const { mesh, phase } of beams) {
        mesh.rotation.z = Math.sin(time * 0.06 + phase) * 0.5;
        mesh.rotation.x = Math.cos(time * 0.045 + phase * 1.3) * 0.28;
      }
    },
  };
}

/* ---------------------------------------------------------- flying traffic */

export function createFlyers(rng: Rng, count: number): Part {
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.3, 0.3, 8),
    new THREE.MeshBasicMaterial({ color: "#ffffff" }),
    count
  );
  mesh.frustumCulled = false;
  const palette = [NEON.cyan, NEON.violet, NEON.blue, NEON.pink, "#e3c4ff"].map((hex) => color(hex).multiplyScalar(1.7));
  const flyers = Array.from({ length: count }, (_, i) => {
    const across = i % 3 === 0; // every third one crosses over the street
    mesh.setColorAt(i, palette[i % palette.length]);
    return {
      across,
      lane: across ? rng.pick([-64, -168, -252]) : rng.range(-7, 7),
      y: rng.pick([36, 47, 58, 72]) + rng.range(-2, 2),
      at: across ? rng.range(-220, 220) : rng.range(STREET_END, 0),
      speed: rng.range(14, 30) * (rng.chance(0.5) ? 1 : -1),
    };
  });
  const dummy = new THREE.Object3D();
  return {
    object: mesh,
    update(_time, dt) {
      flyers.forEach((f, i) => {
        f.at += f.speed * dt;
        if (f.across) {
          if (f.at > 220) f.at -= 440;
          if (f.at < -220) f.at += 440;
          dummy.position.set(f.at, f.y, f.lane);
          dummy.rotation.y = Math.PI / 2;
        } else {
          if (f.at > 0) f.at += STREET_END;
          if (f.at < STREET_END) f.at -= STREET_END;
          dummy.position.set(f.lane, f.y, f.at);
          dummy.rotation.y = 0;
        }
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/* -------------------------------------------------------------------- rain */

export function createRain(rng: Rng, count: number): Part {
  const positions = new Float32Array(count * 6);
  const speeds = new Float32Array(count);
  const reset = (i: number, fromTop: boolean) => {
    const x = rng.range(-40, 40);
    const y = fromTop ? rng.range(28, 40) : rng.range(0, 40);
    const z = rng.range(-70, 22);
    const length = rng.range(0.7, 1.6);
    positions.set([x, y, z, x + 0.1, y - length, z], i * 6);
    speeds[i] = rng.range(30, 46);
  };
  for (let i = 0; i < count; i++) reset(i, false);
  const geo = new THREE.BufferGeometry();
  const attribute = new THREE.BufferAttribute(positions, 3);
  attribute.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", attribute);
  const lines = new THREE.LineSegments(
    geo,
    new THREE.LineBasicMaterial({ color: "#9fb4ff", transparent: true, opacity: 0.14 })
  );
  lines.frustumCulled = false;
  return {
    object: lines,
    update(_time, dt) {
      for (let i = 0; i < count; i++) {
        const fall = speeds[i] * dt;
        positions[i * 6 + 1] -= fall;
        positions[i * 6 + 4] -= fall;
        if (positions[i * 6 + 4] < 0) reset(i, true);
      }
      attribute.needsUpdate = true;
    },
  };
}

/* ------------------------------------------------------------------- haze */

/** Soft pools of coloured light hanging in the wet air along the street. */
export function createHaze(rng: Rng, texture: THREE.Texture, count: number): Part {
  const group = new THREE.Group();
  const hues = [NEON.pink, NEON.violet, NEON.cyan, NEON.blue, NEON.purple];
  for (let i = 0; i < count; i++) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texture,
        color: color(hues[i % hues.length]),
        opacity: rng.range(0.025, 0.06),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const side = i % 2 === 0 ? -1 : 1;
    sprite.position.set(side * rng.range(9, 15), rng.range(4, 20), 6 - (i / count) * 300);
    sprite.scale.setScalar(rng.range(28, 52));
    group.add(sprite);
  }
  return { object: group };
}

/* --------------------------------------------------------------- data core */

/** Wireframe hologram hovering over the end of the boulevard. */
export function createCore(): Part {
  const CORE_Y = 128;
  const group = new THREE.Group();
  group.position.set(0, CORE_Y, STREET_END + 10);
  group.scale.setScalar(2);

  const line = (hex: string) => new THREE.LineBasicMaterial({ color: color(hex).multiplyScalar(1.1), fog: false });
  const solid = (hex: string, power: number) => new THREE.MeshBasicMaterial({ color: color(hex).multiplyScalar(power), fog: false });

  const outer = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(13, 1)), line("#c98fff"));
  const inner = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(6.5, 0)), line(NEON.cyan));
  const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 0), solid("#e3c4ff", 2.4));
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(21, 0.14, 6, 160), solid(NEON.blue, 1.8));
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(25, 0.1, 6, 160), solid(NEON.violet, 1.6));
  ringA.rotation.x = Math.PI / 2.3;
  ringB.rotation.x = Math.PI / 1.8;
  group.add(outer, inner, heart, ringA, ringB);

  return {
    object: group,
    update(time) {
      group.position.y = CORE_Y + Math.sin(time * 0.4) * 2;
      outer.rotation.set(time * 0.06, time * 0.1, 0);
      inner.rotation.set(-time * 0.15, -time * 0.09, time * 0.05);
      heart.rotation.set(time * 0.3, time * 0.45, 0);
      ringA.rotation.z = time * 0.12;
      ringB.rotation.z = -time * 0.09;
    },
  };
}
