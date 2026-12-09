import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import {
  DESK_Y,
  MONITOR,
  SCREEN,
  WINDOW,
  buildCable,
  buildDesk,
  buildFloppies,
  buildKeyboard,
  buildMonitor,
  buildMouse,
  buildMug,
  buildNeonSign,
  buildPlant,
  buildRoom,
  createMaterials,
} from "./props";
import { FINISH_SHADER, PANEL_FRAG, PANEL_VERT, WINDOW_FRAG, WINDOW_VERT } from "./shaders";
import { SCRIPT_END, createTerminal } from "./terminal";
import { PALETTE, createBokehTexture, createNoiseTexture, createSoftDot, createWoodTextures } from "./textures";

// A developer's desk at night, seen square-on: a thin-bezel monitor fills most
// of the frame, powers on, boots, and asks for a click. The click flies the
// camera into the screen. A warm lamp picks out the desk; the rainy window, a
// wall-wash strip and a neon </> sign fill in the dark room around it.

export type DeskOptions = {
  mobile: boolean;
  /** "full" plays the whole boot; "short" lights straight onto the start screen. */
  intro: "full" | "short";
  /** CSS font-family lists for the terminal text and the arcade start prompt. */
  fonts: { terminal: string; arcade: string };
  /** Called once, when the boot has finished. */
  onBooted: () => void;
};

export type DeskHandle = {
  render: (time: number, dt: number) => void;
  resize: (w: number, h: number) => void;
  setPointer: (x: number, y: number) => void;
  /** 0 → 1: how far the camera has flown from the desk view into the screen. */
  setZoom: (zoom: number) => void;
  /** Jump to the end of the boot. */
  skip: () => void;
  refreshFonts: () => void;
  dispose: () => void;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);
/** How close to the glass the dive ends; from here the picture fills any viewport. */
const ZOOM_DISTANCE = 0.2;
const BLOOM = 0.28;
const FOV = 26; // a long lens keeps the square-on view free of distortion

export function createDeskScene(canvas: HTMLCanvasElement, options: DeskOptions): DeskHandle {
  const { mobile, intro, fonts, onBooted } = options;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const basePixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(basePixelRatio);
  RectAreaLightUniformsLib.init();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#030209");

  /* ---- reflections: a dark box with the room's light sources painted in ---- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial({ color: "#05040c", side: THREE.BackSide })));
  const panel = (w: number, h: number, hex: string, power: number, x: number, y: number, z: number) => {
    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(power), side: THREE.DoubleSide })
    );
    p.position.set(x, y, z);
    p.lookAt(0, 0, 0);
    envScene.add(p);
  };
  panel(3, 2.2, "#4b3fd0", 1.2, 1.5, 1, -4.5);
  panel(6, 0.15, PALETTE.purple, 3, 0, -0.6, -4.5);
  panel(1.2, 0.9, "#7fe6ff", 1.4, 0, 0.4, 4.5);
  const envTarget = pmrem.fromScene(envScene, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  /* ---- the set ---- */
  const noise = createNoiseTexture();
  const wood = createWoodTextures();
  const m = createMaterials(noise, wood);

  scene.add(buildRoom(m), buildDesk(m));

  const monitor = buildMonitor(m);
  monitor.group.position.set(0, DESK_Y, -0.22); // square-on to the camera
  scene.add(monitor.group);

  const terminal = createTerminal(fonts, mobile ? "TAP TO ENTER" : "CLICK TO ENTER");
  const display = new THREE.ShaderMaterial({
    vertexShader: PANEL_VERT,
    fragmentShader: PANEL_FRAG,
    uniforms: {
      uMap: { value: terminal.texture },
      uGlow: { value: 0 },
      uPixels: { value: new THREE.Vector2(terminal.width, terminal.height) },
    },
  });
  monitor.screen.material = display;

  const keyboard = buildKeyboard(m);
  keyboard.position.set(-0.01, DESK_Y + 0.003, 0.03);
  keyboard.rotation.set(0.05, -0.03, 0);
  const mouse = buildMouse(m);
  mouse.position.set(0.29, DESK_Y + 0.003, 0.05);
  mouse.rotation.y = -0.16;
  const mug = buildMug(m);
  mug.position.set(-0.47, DESK_Y, -0.04);
  mug.rotation.y = 0.9;
  const floppies = buildFloppies(m);
  floppies.position.set(-0.29, DESK_Y + 0.003, 0.05);
  floppies.rotation.y = 0.35;
  const plant = buildPlant(m);
  plant.position.set(0.5, DESK_Y, -0.3);
  const sign = buildNeonSign(m);
  const cables = [
    buildCable(m, [[-0.01, DESK_Y + 0.012, -0.04], [-0.05, DESK_Y + 0.004, -0.12], [-0.12, DESK_Y + 0.003, -0.3], [-0.18, DESK_Y + 0.003, -0.52]]),
    buildCable(m, [[0, DESK_Y + 0.2, -0.56], [0.08, DESK_Y + 0.05, -0.59], [0.18, DESK_Y - 0.2, -0.6]]),
  ];
  scene.add(keyboard, mouse, mug, floppies, plant, sign, ...cables);

  // the window glass shows the city through the rain
  const city = createBokehTexture();
  const windowSize = new THREE.Vector2(WINDOW.x1 - WINDOW.x0, WINDOW.y1 - WINDOW.y0);
  const glass = new THREE.ShaderMaterial({
    vertexShader: WINDOW_VERT,
    fragmentShader: WINDOW_FRAG,
    uniforms: { uCity: { value: city }, uTime: { value: 0 }, uSize: { value: windowSize } },
  });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(windowSize.x, windowSize.y), glass);
  pane.position.set((WINDOW.x0 + WINDOW.x1) / 2, (WINDOW.y0 + WINDOW.y1) / 2, WINDOW.z - 0.09);
  scene.add(pane);

  // soft bounce on the wall: one pool behind the sign, a wider one behind the monitor
  const dot = createSoftDot();
  const glowPlane = (w: number, h: number, hex: string, power: number) =>
    new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        map: dot,
        color: new THREE.Color(hex).multiplyScalar(power),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
  const halo = glowPlane(0.8, 0.62, PALETTE.violet, 0.14);
  const backGlow = glowPlane(1.9, 1.25, PALETTE.purple, 0.2);
  backGlow.position.set(0, DESK_Y + 0.3, WINDOW.z + 0.003);
  scene.add(halo, backGlow);

  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || mesh === pane || mesh === halo || mesh === backGlow || mesh === monitor.screen) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });

  /* ---- lights ---- */
  scene.add(new THREE.HemisphereLight("#3a2f78", "#080510", 0.22));

  const screenLight = new THREE.RectAreaLight("#8fe9ff", 0, SCREEN.w, SCREEN.h);
  screenLight.position.set(0, monitor.screenY, 0.02);
  screenLight.rotation.y = Math.PI; // shine out of the screen
  monitor.group.add(screenLight);

  const windowLight = new THREE.RectAreaLight("#5d52ff", 2.4, windowSize.x, windowSize.y);
  windowLight.position.copy(pane.position).setZ(WINDOW.z + 0.01);
  windowLight.rotation.y = Math.PI;
  scene.add(windowLight);

  const wallWash = new THREE.RectAreaLight(PALETTE.purple, 7, 3.2, 0.05);
  wallWash.position.set(0, DESK_Y + 0.035, WINDOW.z + 0.04);
  wallWash.lookAt(0, 1.8, WINDOW.z - 0.4);
  scene.add(wallWash);

  const neonLight = new THREE.PointLight(PALETTE.violet, 0.5, 1.4, 2);
  scene.add(neonLight);

  // a desk lamp out of frame to the upper left: the warm key that models the case
  const lamp = new THREE.SpotLight("#ffd0a6", 13, 6, 0.4, 0.9, 2);
  lamp.position.set(-1.15, 1.95, 1.15);
  lamp.target.position.set(0, DESK_Y + 0.2, -0.15);
  lamp.castShadow = !mobile;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.01;
  lamp.shadow.radius = 4;
  scene.add(lamp, lamp.target);

  /* ---- small life: steam off the mug, dust in the screen light ---- */
  const steam: THREE.Sprite[] = [];
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: dot, color: "#cfd4ff", transparent: true, opacity: 0, depthWrite: false })
    );
    scene.add(puff);
    steam.push(puff);
  }
  const dustCount = mobile ? 50 : 110;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSeeds = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPositions.set([-0.45 + Math.random() * 0.9, DESK_Y + 0.05 + Math.random() * 0.55, -0.1 + Math.random() * 0.6], i * 3);
    dustSeeds[i] = Math.random() * 100;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions.slice(), 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      map: dot,
      color: "#9fdcff",
      size: 0.0035,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  scene.add(dust);

  /* ---- camera ---- */
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, 40);
  const camEnd = new THREE.Vector3();
  const camStart = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  const pointer = new THREE.Vector2();
  // the dive ends square-on to the panel, just off the glass
  scene.updateMatrixWorld(true);
  const screenCenter = monitor.screen.getWorldPosition(new THREE.Vector3());
  const screenNormal = monitor.screen.getWorldDirection(new THREE.Vector3());
  const camZoom = screenCenter.clone().addScaledVector(screenNormal, ZOOM_DISTANCE);
  const camBase = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  let zoom = 0;

  /* ---- post-processing ---- */
  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: mobile ? 0 : 4 })
  );
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), BLOOM, 0.5, 0.9);
  composer.addPass(bloom);
  const finish = new ShaderPass(FINISH_SHADER);
  composer.addPass(finish);
  composer.addPass(new OutputPass());

  /* ---- timeline ---- */
  const plan =
    intro === "full"
      ? { led: 0.45, light: 0.75, on: 1.05, script: 0, dolly: 5 }
      : { led: 0.05, light: 0.12, on: 0.3, script: SCRIPT_END, dolly: 0 };
  const endTime = plan.on + SCRIPT_END - plan.script;
  let warp = 0;
  let lastTime = 0;
  let booted = false;

  const ledStandby = new THREE.Color(PALETTE.amber).multiplyScalar(0.5);
  const ledOn = new THREE.Color("#57ffb4").multiplyScalar(3);

  /* ---- adaptive quality ---- */
  let size = { w: 1, h: 1 };
  let quality = 0; // 0 full · 1 lower resolution · 2 no shadows, lowest resolution
  let frames = 0;
  let elapsed = 0;
  let slowWindows = 0;
  const applyQuality = () => {
    const ratio = quality === 0 ? basePixelRatio : quality === 1 ? Math.min(basePixelRatio, 1) * 0.85 : 0.7;
    renderer.setPixelRatio(ratio);
    composer.setPixelRatio(ratio);
    renderer.setSize(size.w, size.h, false);
    composer.setSize(size.w, size.h);
    if (quality === 2) {
      renderer.shadowMap.enabled = false;
      lamp.castShadow = false;
    }
  };
  const watchPerformance = (dt: number) => {
    if (quality === 2 || dt === 0) return;
    frames++;
    if (frames <= 90) return;
    elapsed += dt;
    if (frames < 180) return;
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
      lastTime = time;
      const t = time + warp;

      // power: standby LED → the backlight comes up → boot script
      monitor.led.color.copy(t >= plan.led ? ledOn : ledStandby);
      const glow = easeOut((t - plan.light) / 0.3);
      screenLight.intensity = 3.2 * glow;
      terminal.update(t >= plan.on ? t - plan.on + plan.script : -1);
      if (!booted && t >= endTime) {
        booted = true;
        onBooted();
      }

      // camera: a slow push in on first boot and a gentle drift with the pointer…
      const k = plan.dolly ? easeOut(t / plan.dolly) : 1;
      const loose = 1 - zoom;
      camBase.lerpVectors(camStart, camEnd, k);
      camBase.x += (Math.sin(time * 0.1) * 0.012 + pointer.x * 0.05) * loose;
      camBase.y += -pointer.y * 0.03 * loose;
      // …then the click flies it into the screen. The distance shrinks
      // geometrically, so the picture grows at an even rate all the way in.
      const ratio = ZOOM_DISTANCE / camBase.distanceTo(screenCenter);
      const travel = (1 - Math.pow(ratio, zoom)) / (1 - ratio);
      camera.position.lerpVectors(camBase, camZoom, travel);
      camera.lookAt(camTarget.lerpVectors(lookAt, screenCenter, travel));
      // up close the picture would bloom into fog, so the glow eases off
      bloom.strength = BLOOM * (1 - 0.7 * zoom);
      display.uniforms.uGlow.value = glow * (1 - 0.3 * zoom);

      // steam curls up off the mug and fades
      steam.forEach((puff, i) => {
        const life = (time * 0.22 + i / steam.length) % 1;
        puff.position.set(
          mug.position.x + Math.sin(time * 0.7 + i * 1.7) * 0.012 * life,
          DESK_Y + 0.085 + life * 0.16,
          mug.position.z + Math.cos(time * 0.5 + i) * 0.01 * life
        );
        const s = 0.02 + life * 0.06;
        puff.scale.set(s, s, s);
        puff.material.opacity = Math.sin(life * Math.PI) * 0.05;
      });

      // dust: slow brownian drift
      const pos = dustGeometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        const seed = dustSeeds[i];
        pos.setXYZ(
          i,
          dustPositions[i * 3] + Math.sin(time * 0.13 + seed) * 0.03,
          dustPositions[i * 3 + 1] + Math.sin(time * 0.09 + seed * 1.3) * 0.04,
          dustPositions[i * 3 + 2] + Math.cos(time * 0.11 + seed) * 0.03
        );
      }
      pos.needsUpdate = true;

      glass.uniforms.uTime.value = time;
      finish.uniforms.uTime.value = time;
      watchPerformance(dt);
      composer.render();
    },
    resize(w, h) {
      size = { w, h };
      const aspect = w / h;
      camera.aspect = aspect;
      // The monitor stands about three quarters of the frame tall; narrower
      // screens are limited by its width instead.
      const portrait = aspect < 1;
      const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      const distance = Math.max(MONITOR.h / 0.74 / (2 * tan), MONITOR.w / (portrait ? 0.95 : 0.88) / (2 * tan * aspect));
      const centre = DESK_Y + MONITOR.h / 2;
      camera.fov = FOV;
      lookAt.set(0, centre + (portrait ? 0.18 : -0.015), monitor.group.position.z);
      camEnd.set(0, lookAt.y + distance * 0.075, monitor.group.position.z + distance);
      camStart.copy(camEnd).add(new THREE.Vector3(0, 0.02, distance * 0.14));

      // The neon sign hangs above the monitor on a tall screen. On a wide one
      // it takes the strip of wall left of the monitor, if there is one.
      const toWall = (distance + monitor.group.position.z - WINDOW.z) / distance;
      const edge = (MONITOR.w / 2) * toWall;
      const strip = tan * aspect * distance * toWall - edge;
      sign.visible = halo.visible = portrait || strip > 0.16;
      neonLight.intensity = sign.visible ? 0.5 : 0;
      if (portrait) {
        sign.scale.setScalar(0.62);
        sign.position.set(0, DESK_Y + MONITOR.h + 0.16, WINDOW.z + 0.03);
      } else {
        sign.scale.setScalar(Math.min(0.62, strip * 1.9));
        sign.position.set(-edge - strip * 0.52, DESK_Y + 0.36, WINDOW.z + 0.03);
      }
      halo.position.set(sign.position.x, sign.position.y + 0.06, WINDOW.z + 0.002);
      neonLight.position.set(sign.position.x, sign.position.y + 0.06, WINDOW.z + 0.18);
      camera.updateProjectionMatrix();
      applyQuality();
    },
    setPointer(x, y) {
      pointer.set(x, y);
    },
    setZoom(value) {
      zoom = clamp01(value);
    },
    skip() {
      if (lastTime + warp < endTime) warp = endTime - lastTime;
    },
    refreshFonts() {
      terminal.invalidate();
    },
    dispose() {
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        for (const mat of Array.isArray(material) ? material : material ? [material] : []) {
          for (const value of Object.values(mat)) {
            if (value instanceof THREE.Texture) value.dispose();
          }
          mat.dispose();
        }
      });
      terminal.texture.dispose();
      city.dispose();
      envTarget.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
