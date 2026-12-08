"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

// 3D flythrough of a neon city: procedural buildings, a scrolling grid road,
// flying light trails, rain, and a wireframe "data core" in the sky, with bloom.

const SPEED = 14; // world units per second toward the camera
const CITY_DEPTH = 420; // z range buildings cycle through
const HAZE = "#1c0f4e"; // fog + sky horizon colour (must match to hide the far edge)

const color = (hex: string) => new THREE.Color(hex);

// ───────────── Shaders ─────────────

const BUILDING_VERT = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vNormalL;
  varying float vSeed;
  varying float vHeight;
  #include <fog_pars_vertex>
  void main() {
    vec3 scale = vec3(
      length(instanceMatrix[0].xyz),
      length(instanceMatrix[1].xyz),
      length(instanceMatrix[2].xyz)
    );
    vLocal = position * scale;
    vNormalL = normal;
    vHeight = scale.y;
    vSeed = float(gl_InstanceID);
    vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const BUILDING_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uBody;
  uniform vec3 uWin1;
  uniform vec3 uWin2;
  uniform vec3 uWin3;
  uniform vec3 uRim;
  varying vec3 vLocal;
  varying vec3 vNormalL;
  varying float vSeed;
  varying float vHeight;
  #include <fog_pars_fragment>

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec3 col = uBody;

    if (vNormalL.y < 0.5) {
      bool side = abs(vNormalL.x) > 0.5;
      vec2 uv = side ? vLocal.zy : vLocal.xy;
      vec2 g = uv / vec2(1.1, 1.6);
      vec2 cell = floor(g);
      vec2 f = fract(g);
      float inWin = step(0.26, f.x) * step(f.x, 0.74) * step(0.3, f.y) * step(f.y, 0.72);
      float h = hash(cell + vSeed * 7.31 + (side ? 13.0 : 0.0));
      float lit = step(0.66, h);
      // a few windows blink
      float blinker = step(0.965, hash(cell * 1.7 + vSeed));
      lit *= mix(1.0, step(0.0, sin(uTime * 2.4 + h * 40.0)), blinker);
      float pick = hash(cell + vSeed * 3.1 + 5.0);
      vec3 wc = pick < 0.45 ? uWin1 : (pick < 0.8 ? uWin2 : uWin3);
      col = mix(col, wc * (0.55 + 0.7 * hash(cell + 2.0)), inWin * lit);
    }

    // neon trim along the roofline on some towers
    float trim = smoothstep(vHeight - 0.4, vHeight - 0.08, vLocal.y);
    col += uRim * trim * step(0.5, hash(vec2(vSeed, 1.0))) * 1.6;

    gl_FragColor = vec4(col, 1.0);
    #include <fog_fragment>
  }
`;

const GROUND_VERT = /* glsl */ `
  varying vec3 vWorld;
  #include <fog_pars_vertex>
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const GROUND_FRAG = /* glsl */ `
  uniform float uOffset;
  uniform vec3 uBase;
  uniform vec3 uLineX;
  uniform vec3 uLineZ;
  uniform vec3 uLane;
  varying vec3 vWorld;
  #include <fog_pars_fragment>

  float gridLine(float coord, float size, float width) {
    float c = coord / size;
    float d = abs(fract(c - 0.5) - 0.5) / fwidth(c);
    return 1.0 - min(d / width, 1.0);
  }

  void main() {
    vec2 p = vec2(vWorld.x, vWorld.z - uOffset);
    float road = 1.0 - step(7.0, abs(p.x));

    vec3 col = uBase;
    col += uLineX * gridLine(p.x, 9.0, 1.0) * (1.0 - road) * 0.55;
    col += uLineZ * gridLine(p.y, 9.0, 1.0) * 0.55;

    // road: darker asphalt, glowing edges, dashed centre lanes
    col = mix(col, uBase * 0.5, road * 0.7);
    float edge = 1.0 - smoothstep(0.06, 0.3, abs(abs(p.x) - 7.0));
    float lane = (1.0 - smoothstep(0.05, 0.16, abs(abs(p.x) - 2.4))) * step(0.55, fract(p.y / 9.0));
    col += uLane * (edge * 0.75 + lane * road * 0.55);

    gl_FragColor = vec4(col, 1.0);
    #include <fog_fragment>
  }
`;

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uHorizon;
  uniform vec3 uTop;
  varying vec3 vDir;
  void main() {
    float t = smoothstep(-0.02, 0.45, vDir.y);
    gl_FragColor = vec4(mix(uHorizon, uTop, t), 1.0);
  }
`;

// ───────────── Scene ─────────────

type SceneHandle = {
  render: (time: number, dt: number) => void;
  resize: (w: number, h: number) => void;
  setPointer: (x: number, y: number) => void;
  dispose: () => void;
};

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function createScene(canvas: HTMLCanvasElement, mobile: boolean): SceneHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1 : 1.25));

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(HAZE, 0.0105);

  const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 1200);
  const camBase = new THREE.Vector3(0, 6.5, 16);
  const lookAt = new THREE.Vector3(0, 9, -120);
  camera.position.copy(camBase);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(o: T) => (disposables.push(o), o);

  // Sky dome
  const sky = new THREE.Mesh(
    track(new THREE.SphereGeometry(600, 32, 16)),
    track(
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        uniforms: { uHorizon: { value: color(HAZE) }, uTop: { value: color("#05040f") } },
        side: THREE.BackSide,
        depthWrite: false,
      })
    )
  );
  scene.add(sky);

  // Stars
  const starCount = mobile ? 300 : 700;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = rand(0.08, 1.2);
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * 500;
    starPos[i * 3 + 1] = Math.sin(phi) * 500;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * 500;
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  scene.add(
    new THREE.Points(
      starGeo,
      track(new THREE.PointsMaterial({ color: "#d8d2ff", size: 1.4, sizeAttenuation: false, fog: false }))
    )
  );

  // Ground
  const groundMat = track(
    new THREE.ShaderMaterial({
      vertexShader: GROUND_VERT,
      fragmentShader: GROUND_FRAG,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uOffset: { value: 0 },
          uBase: { value: color("#0a0722") },
          uLineX: { value: color("#a43dff") },
          uLineZ: { value: color("#2b66ff") },
          uLane: { value: color("#5ee7ff") },
        },
      ]),
    })
  );
  const ground = new THREE.Mesh(track(new THREE.PlaneGeometry(600, 900)), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -400;
  scene.add(ground);

  // Buildings (one instanced box, base at y = 0)
  const buildingCount = mobile ? 130 : 280;
  const boxGeo = track(new THREE.BoxGeometry(1, 1, 1));
  boxGeo.translate(0, 0.5, 0);
  const buildingMat = track(
    new THREE.ShaderMaterial({
      vertexShader: BUILDING_VERT,
      fragmentShader: BUILDING_FRAG,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 },
          uBody: { value: color("#0b0826") },
          uWin1: { value: color("#b866ff") },
          uWin2: { value: color("#4d8bff") },
          uWin3: { value: color("#5ee7ff") },
          uRim: { value: color("#c98fff") },
        },
      ]),
    })
  );
  const buildings = new THREE.InstancedMesh(boxGeo, buildingMat, buildingCount);
  buildings.frustumCulled = false;
  const bData = Array.from({ length: buildingCount }, (_, i) => {
    const sideSign = i % 2 === 0 ? -1 : 1;
    const nearRoad = Math.random() < 0.6;
    const w = rand(5, 12);
    return {
      x: sideSign * (nearRoad ? rand(11, 20) : rand(22, 70)),
      z: rand(-CITY_DEPTH + 20, 20),
      w,
      d: rand(5, 12),
      h: nearRoad ? rand(10, 46) : rand(18, 80),
    };
  });
  const dummy = new THREE.Object3D();
  const placeBuildings = () => {
    bData.forEach((b, i) => {
      dummy.position.set(b.x, 0, b.z);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      buildings.setMatrixAt(i, dummy.matrix);
    });
    buildings.instanceMatrix.needsUpdate = true;
  };
  placeBuildings();
  scene.add(buildings);

  // Flying light trails
  const trailCount = mobile ? 14 : 28;
  const trailGeo = track(new THREE.BoxGeometry(0.25, 0.25, 7));
  const trailMat = track(new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  const trails = new THREE.InstancedMesh(trailGeo, trailMat, trailCount);
  trails.frustumCulled = false;
  const trailPalette = ["#5ee7ff", "#b866ff", "#4d8bff", "#e3c4ff"].map(color);
  const tData = Array.from({ length: trailCount }, () => ({
    x: rand(-12, 12),
    y: rand(14, 34),
    z: rand(-CITY_DEPTH, -10),
    speed: rand(40, 90) * (Math.random() < 0.3 ? -1 : 1),
  }));
  tData.forEach((_, i) => trails.setColorAt(i, trailPalette[i % trailPalette.length].clone().multiplyScalar(1.4)));
  scene.add(trails);

  // Rain
  const dropCount = mobile ? 500 : 1300;
  const rainPos = new Float32Array(dropCount * 6);
  const rainSpeed = new Float32Array(dropCount);
  const resetDrop = (i: number, top: boolean) => {
    const x = rand(-45, 45);
    const y = top ? rand(30, 45) : rand(0, 45);
    const z = rand(-90, 14);
    const len = rand(0.8, 1.8);
    rainPos.set([x, y, z, x + 0.12, y - len, z], i * 6);
    rainSpeed[i] = rand(30, 46);
  };
  for (let i = 0; i < dropCount; i++) resetDrop(i, false);
  const rainGeo = track(new THREE.BufferGeometry());
  const rainAttr = new THREE.BufferAttribute(rainPos, 3);
  rainAttr.setUsage(THREE.DynamicDrawUsage);
  rainGeo.setAttribute("position", rainAttr);
  const rain = new THREE.LineSegments(
    rainGeo,
    track(new THREE.LineBasicMaterial({ color: "#8fa8ff", transparent: true, opacity: 0.32 }))
  );
  rain.frustumCulled = false;
  scene.add(rain);

  // Data core: nested wireframe icosahedra + rings, hovering above the road
  // (the open strip of sky, so no tower ever covers it).
  const CORE_Y = 46;
  const core = new THREE.Group();
  core.position.set(0, CORE_Y, -170);
  const outer = new THREE.LineSegments(
    track(new THREE.EdgesGeometry(track(new THREE.IcosahedronGeometry(13, 1)))),
    track(new THREE.LineBasicMaterial({ color: "#c98fff", fog: false }))
  );
  const inner = new THREE.LineSegments(
    track(new THREE.EdgesGeometry(track(new THREE.IcosahedronGeometry(6.5, 0)))),
    track(new THREE.LineBasicMaterial({ color: "#5ee7ff", fog: false }))
  );
  const heart = new THREE.Mesh(
    track(new THREE.IcosahedronGeometry(2.4, 0)),
    track(new THREE.MeshBasicMaterial({ color: color("#e3c4ff").multiplyScalar(2), fog: false }))
  );
  const ringA = new THREE.Mesh(
    track(new THREE.TorusGeometry(21, 0.14, 6, 160)),
    track(new THREE.MeshBasicMaterial({ color: color("#4d8bff").multiplyScalar(1.6), fog: false }))
  );
  const ringB = new THREE.Mesh(
    track(new THREE.TorusGeometry(25, 0.1, 6, 160)),
    track(new THREE.MeshBasicMaterial({ color: color("#b866ff").multiplyScalar(1.4), fog: false }))
  );
  ringA.rotation.x = Math.PI / 2.3;
  ringB.rotation.x = Math.PI / 1.8;
  core.add(outer, inner, heart, ringA, ringB);
  scene.add(core);

  // Post-processing
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.8, 0.45, 0.5);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const pointer = new THREE.Vector2();
  let offset = 0;
  let size = { w: 1, h: 1 };

  // Adaptive quality: if the first ~2 s run under ~28 fps, drop bloom and resolution.
  let lowQuality = false;
  let sampled = 0;
  let sampledTime = 0;
  const checkPerformance = (dt: number) => {
    if (lowQuality || sampled >= 90 || dt === 0) return;
    sampled++;
    sampledTime += dt;
    if (sampled === 90 && sampledTime / sampled > 1 / 28) {
      lowQuality = true;
      renderer.setPixelRatio(0.75);
      renderer.setSize(size.w, size.h, false);
    }
  };

  return {
    render(time, dt) {
      offset += SPEED * dt;
      groundMat.uniforms.uOffset.value = offset;
      buildingMat.uniforms.uTime.value = time;

      // Buildings drift toward the camera and wrap to the far end
      for (const b of bData) {
        b.z += SPEED * dt;
        if (b.z > 30) b.z -= CITY_DEPTH;
      }
      placeBuildings();

      tData.forEach((t, i) => {
        t.z += (SPEED + t.speed) * dt;
        // wrap before reaching the camera so no trail streaks across the lens
        if (t.z > -10) t.z -= CITY_DEPTH - 10;
        if (t.z < -CITY_DEPTH) t.z += CITY_DEPTH - 10;
        dummy.position.set(t.x, t.y, t.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        trails.setMatrixAt(i, dummy.matrix);
      });
      trails.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < dropCount; i++) {
        const fall = rainSpeed[i] * dt;
        const o = i * 6;
        rainPos[o + 1] -= fall;
        rainPos[o + 4] -= fall;
        if (rainPos[o + 4] < 0) resetDrop(i, true);
      }
      rainAttr.needsUpdate = true;

      core.position.y = CORE_Y + Math.sin(time * 0.8) * 1.6;
      outer.rotation.set(time * 0.12, time * 0.2, 0);
      inner.rotation.set(-time * 0.3, -time * 0.18, time * 0.1);
      heart.rotation.set(time * 0.6, time * 0.9, 0);
      ringA.rotation.z = time * 0.25;
      ringB.rotation.z = -time * 0.18;

      // Ease the camera toward the pointer for parallax
      camera.position.x += (camBase.x + pointer.x * 5 - camera.position.x) * 0.04;
      camera.position.y += (camBase.y - pointer.y * 2.2 - camera.position.y) * 0.04;
      camera.lookAt(lookAt);
      camera.rotation.z += -pointer.x * 0.03;

      checkPerformance(dt);
      if (lowQuality) renderer.render(scene, camera);
      else composer.render();
    },
    resize(w, h) {
      size = { w, h };
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      camera.aspect = w / h;
      // Narrow screens: pull back a little so the core stays in frame
      camera.fov = w < 640 ? 74 : 62;
      // Wide screens: shift the vanishing point right so the core and road
      // converge beside the left-aligned name instead of behind it.
      if (w >= 1024 && w / h > 1.15) camera.setViewOffset(w, h, -w * 0.15, 0, w, h);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    },
    setPointer(x, y) {
      pointer.set(x, y);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      buildings.dispose();
      trails.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}

export default function NeonCity3D({
  className = "",
  onUnsupported,
}: {
  className?: string;
  onUnsupported?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Build the scene and draw the first frame together: if either throws,
    // fall back to the 2D city instead of leaving an invisible canvas.
    let handle: SceneHandle;
    try {
      handle = createScene(canvas, window.matchMedia("(max-width: 767px)").matches);
    } catch {
      onUnsupported?.();
      return;
    }
    try {
      handle.resize(canvas.clientWidth, canvas.clientHeight);
      handle.render(0, 0);
    } catch {
      handle.dispose();
      onUnsupported?.();
      return;
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let visible = true;
    let last = performance.now();
    const start = last;

    const resize = () => handle.resize(canvas.clientWidth, canvas.clientHeight);
    canvas.style.opacity = "1"; // fade in once the first frame exists

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      handle.render((now - start) / 1000, dt);
      raf = requestAnimationFrame(loop);
    };
    const play = () => {
      if (reduceMotion || !visible || raf) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const pause = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    play();

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) play();
      else pause();
    });
    io.observe(canvas);

    const ro = new ResizeObserver(() => {
      resize();
      if (!raf) handle.render(0, 0);
    });
    ro.observe(canvas);

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      handle.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    return () => {
      pause();
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onPointer);
      handle.dispose();
    };
  }, [onUnsupported]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={`block opacity-0 transition-opacity duration-[1200ms] ${className}`}
    />
  );
}
