// GLSL for the neon city. Every material writes linear HDR colour; tone
// mapping and sRGB conversion happen in the three.js chunks at the end.

const NOISE = /* glsl */ `
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float fbm(vec2 p) {
    float sum = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      sum += amp * noise(p);
      p *= 2.03;
      amp *= 0.5;
    }
    return sum;
  }
`;

const OUTPUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/* ------------------------------------------------------------- neon signs */

export const SIGN_VERT = /* glsl */ `
  attribute vec3 color;
  varying vec2 vUv;
  varying vec3 vColor;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vColor = color;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

export const SIGN_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  varying vec2 vUv;
  varying vec3 vColor;
  #include <fog_pars_fragment>

  void main() {
    vec3 col = texture2D(uMap, vUv).rgb * vColor;
    gl_FragColor = vec4(col, 1.0);
    ${OUTPUT}
    #include <fog_fragment>
  }
`;

/* ------------------------------------------------------- animated screens */

export const SCREEN_VERT = /* glsl */ `
  attribute float aKind;
  attribute float aSeed;
  attribute vec2 aSize;
  varying vec2 vUv;
  varying float vKind;
  varying float vSeed;
  varying vec2 vSize;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vKind = aKind;
    vSeed = aSeed;
    vSize = aSize;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

export const SCREEN_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vKind;
  varying float vSeed;
  varying vec2 vSize;
  #include <fog_pars_fragment>
  ${NOISE}

  const vec3 VIOLET = vec3(0.47, 0.13, 1.0);
  const vec3 BLUE = vec3(0.07, 0.26, 1.0);
  const vec3 CYAN = vec3(0.11, 0.8, 1.0);
  const vec3 PINK = vec3(1.0, 0.08, 0.58);
  const vec3 NIGHT = vec3(0.012, 0.01, 0.045);

  // big-pixel mosaic of slow colour blobs, like a low-res video wall
  vec3 mosaic(vec2 m, float t) {
    vec2 cell = floor(m / 1.3);
    float n = fbm(cell * 0.21 + vec2(t * 0.05, -t * 0.03) + vSeed * 17.0);
    float level = floor(n * 6.0) / 5.0;
    vec3 col = mix(NIGHT, BLUE, smoothstep(0.2, 0.45, level));
    col = mix(col, VIOLET, smoothstep(0.4, 0.6, level));
    col = mix(col, PINK, smoothstep(0.58, 0.75, level));
    col = mix(col, CYAN, smoothstep(0.78, 0.95, level));
    vec2 g = fract(m / 1.3);
    return col * step(0.1, g.x) * step(0.1, g.y);
  }

  // spectrum analyser bars
  vec3 equalizer(vec2 m, float t) {
    float col = floor(m.x / 1.1);
    float level = 0.15 + 0.8 * noise(vec2(col * 0.6 + vSeed * 9.0, t * 0.5));
    float y = m.y / vSize.y;
    float lit = step(y, level) * step(0.2, fract(m.x / 1.1)) * step(0.3, fract(m.y / 0.7));
    vec3 c = mix(CYAN, VIOLET, smoothstep(0.2, 0.6, y));
    c = mix(c, PINK, smoothstep(0.6, 0.95, y));
    return NIGHT + c * lit;
  }

  // rows of scrolling blocks, like a ticker too far away to read
  vec3 marquee(vec2 m, float t) {
    float row = floor(m.y / 1.4);
    float speed = 0.3 + 0.7 * hash(vec2(row, vSeed));
    float x = m.x / 0.7 + t * speed * (mod(row, 2.0) < 1.0 ? 1.0 : -1.0);
    float on = step(0.42, hash(vec2(floor(x), row + vSeed * 3.0)));
    on *= step(0.18, fract(x)) * step(0.25, fract(m.y / 1.4)) * step(fract(m.y / 1.4), 0.8);
    vec3 c = mix(CYAN, PINK, hash(vec2(row * 3.7, vSeed + 1.0)));
    c = mix(c, VIOLET, step(0.6, hash(vec2(row, vSeed + 4.0))));
    return NIGHT + c * on;
  }

  // striped retro sun over a grid horizon
  vec3 sun(vec2 m, float t) {
    vec2 p = (m - vSize * vec2(0.5, 0.56)) / min(vSize.x, vSize.y);
    float disc = 1.0 - smoothstep(0.3, 0.31, length(p));
    float cut = step(0.0, p.y) + step(0.45, fract(p.y * 16.0 - t * 0.1)) * step(p.y, 0.0);
    vec3 c = mix(PINK, VIOLET, smoothstep(-0.3, 0.3, p.y));
    vec3 col = mix(NIGHT, BLUE * 0.18, smoothstep(0.5, -0.3, p.y));
    col = mix(col, c, disc * min(cut, 1.0));
    float floorMask = step(p.y, -0.32);
    float gx = abs(fract(p.x / (0.06 + (-p.y - 0.32) * 0.5) * 0.25) - 0.5);
    float gy = abs(fract(0.2 / (-p.y - 0.3) + t * 0.12) - 0.5);
    float grid = step(0.46, max(gx, gy));
    return mix(col, NIGHT + CYAN * grid * 0.9, floorMask);
  }

  void main() {
    vec2 m = vUv * vSize; // metres across the screen
    float t = uTime;
    vec3 col = vKind < 0.5 ? mosaic(m, t) : vKind < 1.5 ? equalizer(m, t) : vKind < 2.5 ? marquee(m, t) : sun(m, t);
    col *= 0.82 + 0.18 * sin(m.y * 14.0); // scanlines
    col *= 1.3;
    gl_FragColor = vec4(col, 1.0);
    ${OUTPUT}
    #include <fog_fragment>
  }
`;

/* ---------------------------------------------------------------- wet road */

export const ROAD_VERT = /* glsl */ `
  uniform mat4 textureMatrix;
  varying vec4 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = textureMatrix * vec4(position, 1.0);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const ROAD_FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float uTime;
  uniform float uRoadHalf;
  uniform float uCrossZ;
  uniform float uCrossHalf;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  varying vec4 vUv;
  varying vec3 vWorld;
  ${NOISE}

  float line(float d, float halfWidth) {
    return 1.0 - smoothstep(halfWidth, halfWidth + 0.05, abs(d));
  }

  void main() {
    vec2 p = vWorld.xz;
    float ax = abs(p.x);
    float mainRoad = 1.0 - smoothstep(uRoadHalf - 0.05, uRoadHalf + 0.05, ax);
    float crossRoad = 1.0 - smoothstep(uCrossHalf - 0.05, uCrossHalf + 0.05, abs(p.y - uCrossZ));
    float road = max(mainRoad, crossRoad);

    // standing water collects in the low spots
    float puddle = smoothstep(0.44, 0.62, fbm(p * 0.085 + 3.1));
    puddle *= mix(0.55, 1.0, road);
    float grain = noise(p * 14.0);

    // road paint: lane dashes, double centre line, edge lines, crossings
    float dash = step(0.5, fract(p.y / 8.0));
    float paint = line(ax - 4.5, 0.07) * dash;
    paint = max(paint, line(ax - 0.2, 0.045) * 0.8);
    paint = max(paint, line(ax - (uRoadHalf - 0.5), 0.07));
    paint *= mainRoad * (1.0 - crossRoad);
    float zebra = step(0.5, fract(p.x / 1.3)) * mainRoad * (1.0 - crossRoad);
    float crossing = line(p.y - 4.0, 1.8) + line(p.y - (uCrossZ + uCrossHalf + 3.0), 1.8) + line(p.y - (uCrossZ - uCrossHalf - 3.0), 1.8);
    paint = max(paint, zebra * min(crossing, 1.0));

    vec3 asphalt = vec3(0.016, 0.015, 0.026) * (0.7 + 0.6 * grain);
    vec2 tile = abs(fract(p / 1.5) - 0.5);
    float seam = smoothstep(0.46, 0.5, max(tile.x, tile.y));
    vec3 pavement = vec3(0.034, 0.031, 0.05) * (0.8 + 0.4 * noise(p * 6.0)) * (1.0 - seam * 0.5);
    vec3 base = mix(pavement, asphalt, road);
    base = mix(base, vec3(0.2, 0.2, 0.27), paint * 0.55 * (1.0 - puddle * 0.7) * (0.5 + 0.5 * grain));
    base += vec3(0.04, 0.04, 0.07) * line(ax - uRoadHalf, 0.06) * (1.0 - crossRoad);

    // reflection: rough asphalt blurs and stretches it, puddles mirror it
    vec3 view = normalize(cameraPosition - vWorld);
    float fresnel = pow(1.0 - clamp(view.y, 0.0, 1.0), 3.0);
    vec2 uv = vUv.xy / vUv.w;
    vec2 ripple = vec2(noise(p * 2.2 + vec2(0.0, uTime * 1.2)), noise(p * 2.2 + vec2(5.2, -uTime * 1.1))) - 0.5;
    vec2 rough = vec2(noise(p * 11.0), noise(p * 11.0 + 9.1)) - 0.5;
    uv += ripple * 0.006 + rough * 0.02 * (1.0 - puddle);
    float blur = mix(2.6, 0.0, puddle);
    float stretch = mix(0.04, 0.008, puddle);
    vec3 refl = texture2D(tDiffuse, uv, blur).rgb * 0.3;
    refl += texture2D(tDiffuse, uv + vec2(0.0, stretch * 0.5), blur).rgb * 0.22;
    refl += texture2D(tDiffuse, uv - vec2(0.0, stretch * 0.5), blur).rgb * 0.22;
    refl += texture2D(tDiffuse, uv + vec2(0.0, stretch), blur).rgb * 0.13;
    refl += texture2D(tDiffuse, uv - vec2(0.0, stretch), blur).rgb * 0.13;

    float gloss = mix(0.4, 1.0, puddle);
    vec3 col = base + refl * mix(0.2, 0.95, fresnel) * gloss;

    float dist = length(cameraPosition - vWorld);
    float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    col = mix(col, uFogColor, fog);

    gl_FragColor = vec4(col, 1.0);
    ${OUTPUT}
  }
`;

/* --------------------------------------------------------------------- sky */

export const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SKY_FRAG = /* glsl */ `
  uniform vec3 uHorizon;
  uniform vec3 uMid;
  uniform vec3 uTop;
  uniform vec3 uGlow;
  uniform float uTime;
  varying vec3 vDir;
  ${NOISE}

  void main() {
    vec3 d = normalize(vDir);
    float h = max(d.y, 0.0);
    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.16, h));
    col = mix(col, uTop, smoothstep(0.1, 0.62, h));

    // light pollution: strongest low down, toward the city centre (-Z)
    float toward = 0.5 + 0.5 * dot(normalize(d.xz + 1e-4), vec2(0.0, -1.0));
    col += uGlow * exp(-h * 7.0) * (0.3 + 0.7 * toward * toward);

    // low cloud deck lit from below
    vec2 cp = d.xz / (h + 0.12);
    float cloud = smoothstep(0.48, 0.85, fbm(cp * 0.9 + vec2(uTime * 0.006, 0.0)));
    cloud *= smoothstep(0.02, 0.2, h) * (1.0 - smoothstep(0.35, 0.8, h));
    col += (uGlow * 0.5 + uMid * 0.6) * cloud * 0.4;

    gl_FragColor = vec4(col, 1.0);
    ${OUTPUT}
  }
`;

/* ------------------------------------------------- far skyline (instanced) */

export const FAR_VERT = /* glsl */ `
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

export const FAR_FRAG = /* glsl */ `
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
      vec2 g = uv / vec2(3.2, 4.4);
      vec2 cell = floor(g);
      vec2 f = fract(g);
      float inWin = step(0.2, f.x) * step(f.x, 0.8) * step(0.3, f.y) * step(f.y, 0.72);
      float h = hash(cell + vSeed * 7.31 + (side ? 13.0 : 0.0));
      float lit = step(0.6, h);
            float pick = hash(cell + vSeed * 3.1 + 5.0);
      vec3 wc = pick < 0.45 ? uWin1 : (pick < 0.8 ? uWin2 : uWin3);
      col = mix(col, wc * (0.5 + 0.9 * hash(cell + 2.0)), inWin * lit);
    }
    // neon crown on some towers
    float trim = smoothstep(vHeight - 1.6, vHeight - 0.3, vLocal.y);
    col += uRim * trim * step(0.45, hash(vec2(vSeed, 1.0))) * 2.2;
    gl_FragColor = vec4(col, 1.0);
    ${OUTPUT}
    #include <fog_fragment>
  }
`;

/* ------------------------------------------------------------ searchlights */

export const BEAM_VERT = /* glsl */ `
  varying vec3 vNormalV;
  varying vec3 vView;
  varying float vAlong;
  void main() {
    vAlong = uv.y;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormalV = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

export const BEAM_FRAG = /* glsl */ `
  uniform vec3 uColor;
  varying vec3 vNormalV;
  varying vec3 vView;
  varying float vAlong;
  void main() {
    // brightest through the middle of the cone, fading with distance
    float core = pow(abs(dot(normalize(vNormalV), normalize(vView))), 2.5);
    float fade = pow(1.0 - vAlong, 1.8);
    gl_FragColor = vec4(uColor * core * fade, 1.0);
    ${OUTPUT}
  }
`;

/* ---------------------------------------------------------- lens finishing */

export const FINISH_SHADER = {
  name: "NeonCityFinish",
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 c = vUv - 0.5;
      float r2 = dot(c, c);
      // chromatic aberration grows toward the corners
      vec2 shift = c * r2 * 0.014;
      vec3 col = vec3(
        texture2D(tDiffuse, vUv + shift).r,
        texture2D(tDiffuse, vUv).g,
        texture2D(tDiffuse, vUv - shift).b
      );
      col *= mix(1.0, 0.5, smoothstep(0.12, 0.6, r2)); // vignette
      col *= vec3(0.97, 0.96, 1.06); // cool grade
      float grain = hash(vUv * vec2(1387.0, 911.0) + fract(uTime) * 61.0) - 0.5;
      col += grain * 0.02 * (0.25 + col);
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};
