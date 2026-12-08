import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { buildCity, type CityContext } from "./buildings";
import { FINISH_SHADER, SCREEN_FRAG, SCREEN_VERT, SIGN_FRAG, SIGN_VERT } from "./shaders";
import { Collector, NEON, makeRandom, type Part } from "./shared";
import { createBeams, createCore, createFarSkyline, createFlyers, createHaze, createRain, createSky } from "./sky";
import { addStreetFurniture, createMonorail, createRoad, createTraffic } from "./street";
import { createFacades, createGlowTexture, createSignAtlas, type SignFonts } from "./textures";

// Assembles the neon city: a composed night boulevard seen from street level,
// rendered in HDR with a mirrored wet road, bloom and a film-like finish.

const HAZE = "#0c0624"; // fog and horizon colour (they must match)
const FOG_DENSITY = 0.0034;
const SEED = 20260;

export type SceneHandle = {
  render: (time: number, dt: number) => void;
  resize: (w: number, h: number) => void;
  setPointer: (x: number, y: number) => void;
  refreshSigns: () => void;
  dispose: () => void;
};

export function createScene(canvas: HTMLCanvasElement, mobile: boolean, fonts: SignFonts): SceneHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.6;
  const basePixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(basePixelRatio);

  const rng = makeRandom(SEED);
  const haze = new THREE.Color(HAZE);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(haze, FOG_DENSITY);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 2600);
  const camBase = new THREE.Vector3(0, 2.4, 24);
  const lookAt = new THREE.Vector3(0, 16, -120);
  camera.position.copy(camBase);

  /* ---- image-based light: glossy glass picks up the sky's glow ---- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(createSky(haze, 4).object);
  const envTarget = pmrem.fromScene(envScene, 0.03);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.9;
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight("#5d4fd0", "#180a2e", 0.3));
  const moon = new THREE.DirectionalLight("#7f8cff", 0.4);
  moon.position.set(-60, 120, 60);
  scene.add(moon);
  // coloured spill from the signs onto walls and street furniture
  const spill: [x: number, y: number, z: number, hex: string][] = [
    [-10, 7, 6, NEON.pink],
    [10, 8, -16, NEON.cyan],
    [-10, 9, -48, NEON.violet],
    [10, 9, -84, NEON.blue],
    [0, 16, -120, NEON.pink],
  ];
  for (const [x, y, z, hex] of spill.slice(0, mobile ? 3 : 5)) {
    const light = new THREE.PointLight(hex, 260, 80, 2);
    light.position.set(x, y, z);
    scene.add(light);
  }

  /* ---- city ---- */
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const facades = createFacades(rng, anisotropy);
  const signs = createSignAtlas(fonts, anisotropy);
  const col = new Collector();
  const ctx: CityContext = { rng, col, facades, signs, signCursor: { h: 0, v: 0, s: 0 } };
  buildCity(ctx);
  addStreetFurniture(ctx);

  const trimMaterial = new THREE.MeshStandardMaterial({ color: "#14121f", roughness: 0.5, metalness: 0.65 });
  const neonMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  const signMaterial = new THREE.ShaderMaterial({
    vertexShader: SIGN_VERT,
    fragmentShader: SIGN_FRAG,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uMap: { value: null } }]),
  });
  signMaterial.uniforms.uMap.value = signs.texture;
  const screenMaterial = new THREE.ShaderMaterial({
    vertexShader: SCREEN_VERT,
    fragmentShader: SCREEN_FRAG,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
  });

  const materials: [key: string, material: THREE.Material][] = [
    ...Object.values(facades).map((f): [string, THREE.Material] => [f.key, f.material]),
    ["trim", trimMaterial],
    ["neon", neonMaterial],
    ["sign", signMaterial],
    ["screen", screenMaterial],
  ];
  for (const [key, material] of materials) {
    const mesh = col.build(key, material);
    if (mesh) scene.add(mesh);
  }

  const road = createRoad(haze, FOG_DENSITY);
  // plain ground shown when the mirror is switched off on slow devices
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 640), new THREE.MeshBasicMaterial({ color: "#07061a" }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.02, -270);
  ground.visible = false;
  scene.add(road.object, ground);

  const sky = createSky(haze);
  const parts: Part[] = [
    sky,
    createFarSkyline(rng, mobile ? 140 : 260),
    createBeams(),
    createFlyers(rng, mobile ? 8 : 14),
    createRain(rng, mobile ? 350 : 700),
    createHaze(rng, createGlowTexture(), mobile ? 10 : 18),
    createCore(),
    createMonorail(trimMaterial, neonMaterial),
    createTraffic(rng, mobile ? 1 : 2),
  ];
  for (const part of parts) scene.add(part.object);

  /* ---- post-processing ---- */
  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: mobile ? 0 : 4 })
  );
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.55, 1);
  composer.addPass(bloom);
  const finish = new ShaderPass(FINISH_SHADER);
  composer.addPass(finish);
  composer.addPass(new OutputPass());

  const pointer = new THREE.Vector2();
  let size = { w: 1, h: 1 };

  /* ---- adaptive quality: step down if the device cannot keep up ---- */
  let quality = 0; // 0 full · 1 lower resolution · 2 no mirror
  let frames = 0;
  let elapsed = 0;
  const applyQuality = () => {
    const ratio = quality === 0 ? basePixelRatio : quality === 1 ? Math.min(basePixelRatio, 1) * 0.8 : 0.65;
    renderer.setPixelRatio(ratio);
    composer.setPixelRatio(ratio);
    renderer.setSize(size.w, size.h, false);
    composer.setSize(size.w, size.h);
    const mirror = quality === 0 ? 0.5 : 0.35;
    road.setSize(size.w * ratio * mirror, size.h * ratio * mirror);
    road.object.visible = quality < 2;
    ground.visible = quality === 2;
  };
  let slowWindows = 0;
  const watchPerformance = (dt: number) => {
    if (quality === 2 || dt === 0) return;
    frames++;
    if (frames <= 90) return; // warm-up: shaders compile, textures upload, the page hydrates
    elapsed += dt;
    if (frames < 180) return;
    // only a sustained slump counts, not a hiccup while something else loads
    slowWindows = elapsed / 90 > 1 / 34 ? slowWindows + 1 : 0;
    if (slowWindows === 3) {
      quality++;
      slowWindows = 0;
      applyQuality();
    }
    frames = 90;
    elapsed = 0;
  };

  return {
    render(time, dt) {
      screenMaterial.uniforms.uTime.value = time;
      road.uniforms.uTime.value = time;
      finish.uniforms.uTime.value = time;
      for (const part of parts) part.update?.(time, dt);

      // barely-there drift, plus gentle parallax toward the pointer
      const driftX = Math.sin(time * 0.08) * 0.3;
      camera.position.x += (camBase.x + driftX + pointer.x * 0.8 - camera.position.x) * 0.03;
      camera.position.y += (camBase.y - pointer.y * 0.3 - camera.position.y) * 0.03;
      camera.lookAt(lookAt);

      watchPerformance(dt);
      composer.render();
    },
    resize(w, h) {
      size = { w, h };
      camera.aspect = w / h;
      // Narrow screens: widen the lens so the street still reads.
      camera.fov = w < 640 ? 68 : 50;
      // Wide screens: shift the vanishing point right, beside the left-aligned name.
      if (w >= 1024 && w / h > 1.15) camera.setViewOffset(w, h, -w * 0.15, 0, w, h);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      applyQuality();
    },
    setPointer(x, y) {
      pointer.set(x, y);
    },
    refreshSigns() {
      signs.redraw();
    },
    dispose() {
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        for (const m of Array.isArray(material) ? material : material ? [material] : []) {
          for (const value of Object.values(m)) {
            if (value instanceof THREE.Texture) value.dispose();
          }
          m.dispose();
        }
      });
      signs.texture.dispose();
      envTarget.dispose();
      road.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
