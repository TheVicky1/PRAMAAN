/**
 * The engraving. Every surface is shaded with ink lines that keep a constant spacing on
 * screen and get thicker as the surface gets darker, the way a banknote portrait is cut.
 */

export const VERTEX = /* glsl */ `
precision highp float;
uniform mat4 uView, uLight;
uniform float uRange, uBuilt, uTime, uGlyphRow;
uniform vec2 uOrigin;
invariant gl_Position;
out vec3 vPos, vNormal, vLight;
out vec2 vUv;
out float vFront;
flat out vec4 vColor;
flat out vec3 vMeta;
flat out int vDetail, vMap;

#if defined(LEAF)
in vec4 iPosition, iQuaternion, iColor;
in vec2 iSize;
#elif defined(TILE)
in vec4 iPosition, iQuaternion, iColor;
in float iGlyph;
#else
in vec4 aNormal, aColor, aMeta;
#endif

vec3 turn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float hash(float n) { return fract(sin(n) * 43758.5453); }
float springUp(float t) { return t >= 1.0 ? 1.0 : 1.0 - exp(-5.5 * t) * cos(9.0 * t); }

void main() {
  vUv = uv;
  float castsShadow = 1.0;
#if defined(LEAF)
  vec4 q = normalize(iQuaternion);
  float gust = sin(uTime * 1.3 + iPosition.x * 0.8 + iPosition.y) * 0.05 + sin(uTime * 3.1 + float(gl_InstanceID)) * 0.025;
  vec3 local = position * vec3(iSize.x, iSize.y, iSize.y);
  local.y += gust * uv.y * iSize.y * 1.6;
  vec3 p = iPosition.xyz + turn(q, local);
  vNormal = turn(q, normal);
  vColor = iColor;
  castsShadow = 1.0 - step(2.0, iPosition.w);
  vMeta = vec3(0.0, mod(iPosition.w, 2.0), hash(float(gl_InstanceID)) * 0.9 + 0.05);
  vDetail = 5; vMap = 0;
#elif defined(TILE)
  vec4 q = normalize(iQuaternion);
  vec3 p = iPosition.xyz + turn(q, position * iPosition.w);
  vNormal = turn(q, normal);
  vColor = iColor;
  vMeta = vec3(0.0, 0.0, hash(iGlyph + 3.7) * 0.9 + 0.05);
  vDetail = 0; vMap = 3;
  vUv = (vec2(mod(iGlyph, 8.0), floor(iGlyph / 8.0)) + vec2(uv.x, 1.0 - uv.y)) / 8.0;
  vUv.y = 1.0 - (uGlyphRow + vUv.y);
#else
  vec3 p = position * uRange;
  vNormal = aNormal.xyz;
  vColor = aColor;
  vec4 m = floor(aMeta * 255.0 + 0.5);
  vMeta = vec3(aMeta.x, step(4.0, mod(m.y, 8.0)), fract((m.z + m.w * 256.0) * 0.6180339) * 0.9 + 0.05);
  castsShadow = 1.0 - step(8.0, m.y);
  vDetail = int(aNormal.w * 127.0 + 0.5); vMap = int(mod(m.y, 4.0));
#endif
  vLight = (uLight * vec4(p, 1.0)).xyz * 0.5 + 0.5;

#if !defined(TILE)
  // On load the campus builds itself out of the paper, starting at the registration desk.
  vFront = uBuilt - distance(p.xz, uOrigin);
  p.y *= springUp(clamp(vFront / 3.4, 0.0, 1.0));
#else
  vFront = 100.0;
#endif
  vPos = p;
#ifdef SHADOW
  gl_Position = castsShadow > 0.5 ? uLight * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
#else
  gl_Position = projectionMatrix * uView * vec4(p, 1.0);
#endif
}`;

/** Fills only the depth buffer: for the shadow map, and so hidden surfaces are never engraved. */
export const DEPTH_FRAGMENT = /* glsl */ `
precision highp float;
in float vFront;
layout(location = 0) out vec4 unused;
void main() {
  if (vFront < 0.0) discard;
  unused = vec4(1.0);
}`;

export const FRAGMENT = /* glsl */ `
precision highp float;
precision highp int;
uniform sampler2D uInk, uLive, uShadow;
uniform vec4 uCellA, uCellB, uLamp[5];
uniform vec3 uSunDirection, uEye;
uniform vec2 uAmbient;
uniform float uCellMix, uScale, uLampsOn, uNight, uTime;
uniform mat4 uView;
in vec3 vPos, vNormal, vLight;
in vec2 vUv;
in float vFront;
flat in vec4 vColor;
flat in vec3 vMeta;
flat in int vDetail, vMap;
layout(location = 0) out vec4 outInk;
layout(location = 1) out vec4 outColor;
layout(location = 2) out vec4 outShape;

float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y);
}
// Lines along c, "px" apart on screen and "w" wide to each side of centre.
float engrave(float c, float px, float w) {
  px *= uScale; w *= uScale;
  float g = max(length(vec2(dFdx(c), dFdy(c))), 1e-6), s = log2(g * px), k = floor(s), f = s - k;
  float p0 = exp2(k), p1 = 2.0 * p0;
  float a = abs(fract(c / p1 - 0.5) - 0.5) * p1 / g, b = abs(fract((c + p0) / p1 - 0.5) - 0.5) * p1 / g;
  return max(smoothstep(w + 0.7, w - 0.7, a), smoothstep(w * (1.0 - f) + 0.7, w * (1.0 - f) - 0.7, b) * step(0.12, 1.0 - f));
}
float line(float c, float w) {
  float g = max(fwidth(c), 1e-6); w *= uScale;
  return smoothstep(w + 0.8, w - 0.8, abs(fract(c - 0.5) - 0.5) / g) * smoothstep(0.35, 0.12, g);
}
float sunlight() {
  if (vLight.x < 0.0 || vLight.x > 1.0 || vLight.y < 0.0 || vLight.y > 1.0) return 1.0;
  float lit = 0.0;
  for (int i = 0; i < 5; i++) {
    vec2 o = i == 0 ? vec2(0) : vec2(i < 3 ? 1 : -1, i % 2 == 0 ? 1 : -1) * 0.00032;
    lit += step(vLight.z - 0.0016, texture(uShadow, vLight.xy + o).r);
  }
  return lit / 5.0;
}

void main() {
  if (vFront < 0.0) discard;
  vec3 n = normalize(gl_FrontFacing ? vNormal : -vNormal), P = vPos;
  float far = vMeta.y, t = vColor.a * 1.25;
  float light = mix(uAmbient.y, 1.0, 0.5 + 0.5 * n.y) * uAmbient.x + max(dot(n, uSunDirection), 0.0) * sunlight();
  for (int i = 0; i < 5; i++) {
    vec3 d = uLamp[i].xyz - P;
    light += uLamp[i].w * uLampsOn * max(dot(n, normalize(d)), 0.0) / max(dot(d, d), 0.25);
  }
  t *= light;
  float tone = t;
  t = mix(t * 0.93, 0.62 + t * 0.42, far * 0.62);
  vec2 sc = gl_FragCoord.xy / uScale;
  vec3 q = P + 0.012 * (vec3(ns(P.zy * 3.0), ns(P.xz * 3.0), ns(P.xy * 3.0)) - 0.5);
  bool flatUp = abs(n.y) > 0.8;
  if (vDetail == 3) t = mix(t, 1.0, 0.35);
  float K = clamp(1.0 - t, 0.0, 1.0) + (ns(sc / 90.0) - 0.5) * 0.05;
  float px = mix(9.5, 8.0, far), pr = 0.85 + 0.3 * ns(sc / vec2(60.0, 14.0));

  // Contour lines first, then two directions of cross-hatching as it gets darker.
  float c1 = flatUp ? q.z : q.y;
  if (vDetail == 5) c1 = vUv.x * 0.12 + vUv.y * 0.03;
  float ink = engrave(c1, px, (0.35 + 3.9 * smoothstep(0.10, 0.95, K)) * pr) * smoothstep(0.07, 0.15, K);
  float soft = 0.09 / max(uScale * 1.6, 0.6);
  float d1 = (sc.x * 0.62 + sc.y * 0.78) / px + ns(sc / 160.0) * 0.9;
  float d2 = (sc.x * 0.80 - sc.y * 0.60) / px + ns(sc / 170.0 + 9.0) * 0.9;
  ink = max(ink, smoothstep(soft, -soft, abs(fract(d1) - 0.5) - (0.05 + 0.30 * smoothstep(0.36, 0.95, K)) * pr) * smoothstep(0.34, 0.42, K));
  ink = max(ink, smoothstep(soft, -soft, abs(fract(d2) - 0.5) - (0.05 + 0.34 * smoothstep(0.62, 1.0, K)) * pr) * smoothstep(0.60, 0.68, K));

  // What the surface is made of.
  float h = flatUp ? P.x : dot(P, normalize(cross(vec3(0, 1, 0), n) + 1e-4)), e = 0.0;
  if (vDetail == 1 && !flatUp) { // brick
    float bh = far > 0.5 ? 0.2 : 0.235;
    e = max(line(P.y / bh, 1.1), line(h / (bh * 2.3) + mod(floor(P.y / bh), 2.0) * 0.5, 1.1)) * 0.8;
  } else if (vDetail == 2) { // wood
    vec2 g = flatUp ? P.xz : abs(n.x) > 0.7 ? P.zy : vec2(h, P.y);
    float w = ns(g * vec2(1.6, 9.0)) * 1.5 + ns(g * vec2(5.0, 30.0)) * 0.35;
    e = engrave(g.y + 0.05 * w, 13.0, 0.8 + 0.7 * ns(g * vec2(4.0, 40.0))) * step(0.42, ns(g * vec2(3.0, 26.0) + 4.0));
    if (flatUp) e = max(e, line(P.z / 0.19, 1.2));
  } else if (vDetail == 3) { // paving
    vec2 g = P.xz / vec2(1.15, 0.62); g.x += 0.5 * mod(floor(g.y), 2.0);
    float s = h1(floor(g));
    e = max(line(g.x, 1.3), line(g.y, 1.3));
    if (s > 0.72) e = max(e, engrave(P.z, 11.0, 1.5 + 1.5 * s));
    e *= smoothstep(-13.0, -3.0, P.z) * 0.85 + 0.1;
  } else if (vDetail == 5) { // leaf veins
    float v = abs(vUv.x - 0.5);
    e = max(smoothstep(1.8, 0.5, v / max(fwidth(vUv.x), 1e-5)) * smoothstep(0.3, 0.1, fwidth(vUv.x)), line(vUv.y * 7.0 - v * 3.2, 0.8) * 0.8);
  } else if (vDetail == 6) { // bark
    float w = ns(vec2(h * 14.0, P.y * 2.2));
    e = engrave(h + 0.09 * w + 0.05 * sin(P.y * 5.0), 11.0, 1.0 + 1.6 * w);
  } else if (vDetail == 7) { // cloth
    e = engrave(P.x + P.y * 0.6, 12.0, 0.6) * 0.55;
  } else if (vDetail == 8 && far < 0.5) { // concrete
    vec2 size = vec2(1.2, 0.6), g = (flatUp ? P.xz : vec2(h, P.y)) / size;
    e = max(line(g.x, 1.0), line(g.y, 1.0)) * 0.7;
    e = max(e, smoothstep(0.016, 0.011, length((abs(fract(g) - 0.5) - vec2(0.38, 0.3)) * size)));
  } else if (vDetail == 9) { // glass
    float b = fract((h * 0.8 + P.y * 0.9) * 0.9);
    e = engrave(h * 0.8 + P.y * 0.9, 12.0, 1.6) * step(0.45, b) * step(b, 0.8);
  }
  ink = max(ink, e * 0.95);

  vec3 color = vColor.rgb;
  float lamp = vMeta.x * step(vMeta.z, uLampsOn * 1.02);
  if (vMap == 1) { // printed signs, badges and screens
    float print = 1.0 - texture(uInk, vUv).r;
    ink = max(ink * (1.0 - 0.55 * step(K, 0.35)), smoothstep(0.3, 0.7, print));
  } else if (vMap >= 2) { // screens and letter blocks drawn in the page's own fonts
    vec3 screen = vMap == 3 ? texture(uLive, vUv).rgb
      : mix(texture(uLive, uCellA.xy + vUv * uCellA.zw).rgb, texture(uLive, uCellB.xy + vUv * uCellB.zw).rgb, uCellMix);
    float print = 1.0 - dot(screen, vec3(0.3, 0.5, 0.2));
    if (vMap == 3) ink = max(ink, smoothstep(0.3, 0.7, print));
    else if (uNight > 0.5) ink = smoothstep(0.2, 0.8, print);
    else { ink = 0.0; color = screen; }
  }

  float viewDepth = -(uView * vec4(P, 1.0)).z;
  outInk = vec4(clamp(ink, 0.0, 1.0), lamp, clamp(tone / 1.6, 0.0, 1.0), far);
  outColor = vec4(color, smoothstep(0.6, 4.5, vFront));
  outShape = vec4(n.xy, viewDepth, vMeta.z);
}`;

export const SCREEN_VERTEX = /* glsl */ `
precision highp float;
out vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const BLUR_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uSource;
uniform vec2 uStep;
uniform float uPick;
in vec2 vUv;
out vec4 outGlow;
void main() {
  float sum = 0.0, weight = 0.0;
  for (int i = -8; i <= 8; i++) {
    float w = exp(-float(i * i) / 26.0);
    vec4 s = texture(uSource, vUv + uStep * float(i));
    sum += w * mix(s.r, s.g, uPick); weight += w;
  }
  outGlow = vec4(sum / weight);
}`;

export const COMPOSITE_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uInkBuffer, uColorBuffer, uShapeBuffer, uGlowNear, uGlowWide;
uniform vec2 uPixel;
uniform float uNight, uScale, uTime, uAspect;
uniform vec4 uBurst[4];
in vec2 vUv;
out vec4 outColor;
const vec3 INK = vec3(0.106, 0.086, 0.259), PAPER = vec3(1.0, 0.780, 0.173), NIGHT = vec3(0.086, 0.102, 0.322);

float outline(vec4 here) {
  float edge = 0.0;
  for (int i = 0; i < 12; i++) {
    float angle = float(i) * 0.5236;
    vec4 there = texture(uShapeBuffer, vUv + vec2(cos(angle), sin(angle)) * uPixel * max(uScale * 2.2, 0.8));
    float zHere = here.w < 0.01 ? 60.0 : here.z, zThere = there.w < 0.01 ? 60.0 : there.z;
    float strength = min(zHere, zThere) > 15.0 ? 0.55 : 1.0;
    edge += max(step(0.0004, abs(here.w - there.w)), smoothstep(0.35, 0.7, distance(here.xy, there.xy))) * strength;
  }
  return smoothstep(0.0, 4.0, edge);
}

float h1(float n) { return fract(sin(n * 91.7) * 43758.5); }

/** One firework, drawn as the short strokes an engraver would use. */
vec3 burst(vec4 b, float index) {
  float age = uTime - b.z;
  if (age < 0.0 || age > 2.6) return vec3(0.0);
  vec2 d = (vUv - b.xy) * vec2(uAspect, 1.0);
  if (age < 0.6) { // the rocket going up
    float rise = age / 0.6, y = d.y + (1.0 - rise) * 0.34;
    return vec3(1.0, 0.85, 0.5) * smoothstep(0.0022, 0.0006, abs(d.x + sin(y * 60.0) * 0.0012)) * smoothstep(-0.09, 0.0, y) * step(y, 0.0);
  }
  age -= 0.6;
  d.y += age * age * 0.022;
  float r = length(d), reach = b.w * (1.0 - exp(-3.2 * age)), light = 0.0;
  for (int ring = 0; ring < 2; ring++) {
    float count = ring == 0 ? 34.0 : 20.0, a = (atan(d.y, d.x) / 6.28318 + 0.5) * count, id = floor(a);
    float size = reach * (ring == 0 ? 1.0 : 0.6) * (0.82 + 0.3 * h1(id + index * 7.0));
    float across = abs(fract(a) - 0.5) / count * 6.28318 * r;
    light += smoothstep(0.0024, 0.0008, across) * smoothstep(size * 0.45, size * 0.9, r) * smoothstep(size, size * 0.985, r);
  }
  vec3 tint = index < 1.0 ? vec3(1.0, 0.78, 0.25) : index < 2.0 ? vec3(0.96, 0.60, 0.72) : index < 3.0 ? vec3(0.45, 0.85, 0.74) : vec3(1.0, 0.52, 0.36);
  return tint * light * smoothstep(2.0, 0.7, age);
}

void main() {
  vec4 a = texture(uInkBuffer, vUv), c = texture(uColorBuffer, vUv), shape = texture(uShapeBuffer, vUv);
  float covered = step(0.01, shape.w), ink = clamp(max(a.r, outline(shape)) * 1.06, 0.0, 1.0), tone = a.b * 1.6, far = a.a * covered;
  if (uNight < 0.5) {
    vec3 color = c.rgb * (0.86 + 0.14 * min(tone, 1.2));
    color = mix(color, PAPER, 0.38 * far);
    color = mix(PAPER, color, covered * c.a);
    outColor = vec4(mix(color, INK, ink * (1.0 - 0.25 * far)), 1.0);
    return;
  }
  float lamp = a.g * covered;
  vec3 base = mix(NIGHT, NIGHT * 0.7 + c.rgb * 0.08, covered);
  float light = (1.0 - ink) * covered * clamp(0.34 + 0.62 * tone, 0.0, 1.0) * (1.0 - 0.42 * far);
  vec3 color = mix(base, vec3(0.965, 0.925, 0.824) * 0.38 + c.rgb * 0.62, light);
  float glow = clamp(texture(uGlowNear, vUv).r * 0.8 + texture(uGlowWide, vUv).r * 0.9, 0.0, 1.0);
  color = 1.0 - (1.0 - color) * (1.0 - vec3(1.0, 0.77, 0.35) * glow * (0.10 + 0.42 * light));
  color = mix(color, vec3(1.0, 0.94, 0.69), lamp * (1.0 - ink));
  if (covered < 0.5) for (int i = 0; i < 4; i++) color += burst(uBurst[i], float(i));
  outColor = vec4(color, 1.0);
}`;
