// GLSL for the desk scene: the monitor panel, the rainy window, and a film finish.

/** Monitor panel: a flat, crisp picture behind glass; the pixel grid only resolves up close. */
export const PANEL_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewW;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewW = cameraPosition - world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const PANEL_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uGlow;   // backlight, 0 when off
  uniform vec2 uPixels;  // the picture's resolution
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewW;

  void main() {
    vec2 c = vUv - 0.5;
    vec3 img = texture2D(uMap, vUv).rgb;
    // a little light spreads through the glass around bright pixels
    vec3 halo = texture2D(uMap, vUv, 4.5).rgb;

    // RGB sub-pixel stripes and the gaps between rows, faded out where they would alias
    float stripeAa = clamp(1.5 - fwidth(vUv.x * uPixels.x) * 4.0, 0.0, 1.0);
    float phase = vUv.x * uPixels.x * 6.28318;
    vec3 stripes = 0.7 + 0.6 * clamp(vec3(cos(phase), cos(phase - 2.0944), cos(phase - 4.1888)), 0.0, 1.0);
    float rowAa = clamp(1.5 - fwidth(vUv.y * uPixels.y) * 4.0, 0.0, 1.0);
    float rows = 1.0 - 0.3 * rowAa * smoothstep(0.35, 0.5, abs(fract(vUv.y * uPixels.y) - 0.5));

    // the backlight leaks a touch of blue even through black
    vec3 lit = (vec3(0.006, 0.008, 0.014) + img * 1.5 + halo * 0.22) * mix(vec3(1.0), stripes, stripeAa) * rows;
    lit *= uGlow * (1.0 - 0.3 * dot(c, c));

    // glass: a faint violet fresnel and a soft diagonal sheen from the window
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(vViewW);
    float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.0);
    float sheen = exp(-pow((c.x - c.y * 0.6 - 0.32) * 5.0, 2.0)) * smoothstep(-0.5, 0.5, c.y);
    vec3 glass = vec3(0.004, 0.004, 0.006) + vec3(0.2, 0.15, 0.42) * fres * 0.35 + vec3(0.05, 0.06, 0.11) * sheen * 0.14;

    gl_FragColor = vec4(glass + lit, 1.0);
  }
`;

/** Window: the out-of-focus city with parallax, seen through rain-speckled glass. */
export const WINDOW_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const WINDOW_FRAG = /* glsl */ `
  uniform sampler2D uCity;
  uniform float uTime;
  uniform vec2 uSize;      // glass size in metres
  varying vec2 vUv;
  varying vec3 vWorld;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  // one layer of droplets: returns (offset.xy, mask)
  vec3 drops(vec2 p, float scale, float density) {
    vec2 g = p * scale;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float n = hash(id);
    vec2 o = (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.55;
    float r = mix(0.07, 0.2, hash(id + 1.3));
    vec2 q = (f - o) * vec2(1.0, 0.85);
    float mask = smoothstep(r, r * 0.7, length(q)) * step(1.0 - density, n);
    return vec3(q / r, mask);
  }

  void main() {
    // the city sits a few metres behind the glass: shift it with the view
    vec3 view = normalize(vWorld - cameraPosition);
    vec2 parallax = view.xy / max(-view.z, 0.25) * 0.12;
    vec2 base = vUv * 0.86 + 0.07 + parallax;

    vec2 p = vUv * uSize;
    // static drops, plus a sparse layer that creeps slowly downward
    vec3 a = drops(p, 80.0, 0.28);
    vec3 b = drops(p + vec2(0.0, uTime * 0.003), 34.0, 0.08);
    vec3 drop = a.z > b.z ? a : b;
    // each drop is a tiny lens: it shows the city flipped and magnified
    vec2 lens = -drop.xy * 0.02 * drop.z;
    vec3 city = texture2D(uCity, base + lens).rgb;
    city *= 1.0 + drop.z * 0.2;
    // bright rim along the bottom edge of every drop
    float rim = drop.z * smoothstep(0.45, 0.95, length(drop.xy)) * smoothstep(-0.2, 0.6, drop.y);
    city += rim * vec3(0.12, 0.14, 0.22);

    // faint mist on the glass, heavier toward the bottom
    city = mix(city, vec3(0.06, 0.04, 0.12), 0.18 + 0.12 * (1.0 - vUv.y));
    gl_FragColor = vec4(city * 1.35, 1.0);
  }
`;

/** Final grade: slight chromatic fringe, vignette, cool tint and grain. */
export const FINISH_SHADER = {
  name: "DeskFinish",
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
      vec2 shift = c * r2 * 0.012;
      vec3 col = vec3(
        texture2D(tDiffuse, vUv + shift).r,
        texture2D(tDiffuse, vUv).g,
        texture2D(tDiffuse, vUv - shift).b
      );
      col *= mix(1.0, 0.45, smoothstep(0.1, 0.6, r2));
      col *= vec3(0.97, 0.96, 1.05);
      float grain = hash(vUv * vec2(1387.0, 911.0) + fract(uTime) * 61.0) - 0.5;
      col += grain * 0.022 * (0.2 + col);
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};
