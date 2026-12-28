import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { LETTER_ROW, LETTERS, printClosing, printDay, type LivePrint } from "./live-print";
import { nextQuality } from "./quality";
import { BLUR_FRAGMENT, COMPOSITE_FRAGMENT, DEPTH_FRAGMENT, FRAGMENT, SCREEN_VERTEX, VERTEX } from "./shaders";

/** A camera position. Widths and offsets are in view-plane units: 1 is as far to the side as ahead. */
interface Shot {
  eye: [number, number, number];
  target: [number, number, number];
  /** Half the width of the view, on landscape and portrait screens. */
  width: [landscape: number, portrait: number];
  /** Keeps the ground at a fixed height above the bottom edge, whatever the screen shape. */
  floor?: number;
  /** Windows wider than this shape see more to the sides, so the campus does not grow up into the text. */
  widest?: number;
  /** Moves the subject right and up, as a share of half the view. */
  place?: { landscape: [number, number]; portrait: [number, number] };
}

interface SceneSetup {
  model: string;
  ink: string;
  print: () => Promise<LivePrint>;
  night: boolean;
  shots: Shot[];
  ambient: number;
  sun: { from: [number, number, number]; strength: number };
  lamps: [number, number, number, number][];
}

const SCENES = {
  day: {
    model: "/art/campus-day.mesh",
    ink: "/art/campus-day-ink.webp",
    print: printDay,
    night: false,
    ambient: 1.45,
    sun: { from: [4.5, 9.5, 11], strength: 2.15 },
    lamps: [],
    shots: [
      { eye: [0, 1.85, 10.5], target: [0, 1.85, 0], width: [0.624, 0.27], floor: 0.212, widest: 1.5 },
      { eye: [0.75, 1.78, 1.75], target: [0.2, 1.58, -0.25], width: [0.5, 0.3], place: { landscape: [0.36, 0.02], portrait: [0, 0.34] } },
      { eye: [-1.75, 1.62, 1.65], target: [-1.2, 1.4, -0.1], width: [0.5, 0.36], place: { landscape: [0.36, 0], portrait: [0, 0.34] } },
      { eye: [3.75, 1.66, 1.35], target: [4.12, 1.36, -0.6], width: [0.62, 0.4], place: { landscape: [0.38, 0.05], portrait: [0, 0.36] } },
    ],
  },
  night: {
    model: "/art/campus-closing.mesh",
    ink: "/art/campus-closing-ink.webp",
    print: printClosing,
    night: true,
    ambient: 1.05,
    sun: { from: [-3, 9.5, 11], strength: 1.5 },
    lamps: [[-4.7, 1.8, -1, 3.5], [0, 2.4, -2.2, 9], [-4.6, 3, 1.2, 8], [4.8, 3, 0.8, 9], [0, 3.4, 1.6, 6]],
    shots: [
      { eye: [-2.4, 3.6, 12.5], target: [0, 2.2, -2], width: [0.62, 0.3], floor: 0.36 },
      { eye: [0, 1.85, 10.5], target: [0, 1.85, 0], width: [0.624, 0.29], floor: 0.212 },
    ],
  },
} satisfies Record<string, SceneSetup>;

export type SceneName = keyof typeof SCENES;

interface MeshPart {
  range: number;
  vertices: number;
  indices: number;
  position: number;
  normal: number;
  uv: number;
  color: number;
  meta: number;
  index: number;
}
interface ModelHeader {
  meshes: MeshPart[];
  leaves: number;
  leafPosition: number;
  leafQuaternion: number;
  leafSize: number;
  leafColor: number;
}

async function loadModel(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok || !response.body) throw new Error(`Could not load ${url}`);
  const buffer = await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const length = new DataView(buffer).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))) as ModelHeader;
  return { buffer, header, start: 4 + length };
}

/** An ordinary image is unpacked while it is sent to the graphics chip, which stops the page. A bitmap is unpacked in the background. */
async function loadPicture(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Could not load ${url}`);
  const bitmap = await createImageBitmap(await response.blob(), { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const texture = new THREE.Texture(bitmap);
  texture.flipY = false;
  texture.needsUpdate = true;
  texture.addEventListener("dispose", () => bitmap.close());
  return texture;
}

/** A curved leaf one unit long and one unit wide. */
function createLeaf() {
  const steps = 5;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const half = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.9) / 2 || 0;
    const bend = -0.28 * u * u;
    position.push(-half, bend + half * 0.2, u, 0, bend, u, half, bend + half * 0.2, u);
    uv.push(0, u, 0.5, u, 1, u);
    if (i) {
      const a = 3 * i - 3;
      const b = 3 * i;
      index.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
    }
  }
  const leaf = new THREE.InstancedBufferGeometry();
  leaf.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  leaf.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  leaf.setIndex(index);
  leaf.computeVertexNormals();
  return leaf;
}

/** Large sharp screens are drawn a little softer, so they cost no more than a laptop. */
const MAX_PIXELS = 4_000_000;
const BLOCK_COLORS = ["#fff4d9", "#f28fb0", "#ffffff", "#3aa596", "#ffd257", "#e2694b", "#fff4d9", "#8d9bf0", "#ffffff", "#f28fb0"];
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Draws the engraved campus in real time. `track` is the element whose scroll moves the
 * camera from the first shot to the last. Returns a function that stops and frees everything.
 */
export async function startCampus(
  canvas: HTMLCanvasElement,
  track: HTMLElement,
  name: SceneName,
  { onReady, onLost, onSlow }: { onReady: () => void; onLost: () => void; onSlow: () => void },
  signal: AbortSignal
): Promise<void> {
  if (signal.aborted) return;
  const setup: SceneSetup = SCENES[name];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  const cleanups: (() => void)[] = [() => renderer.dispose()];
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    cleanups.splice(0).forEach((clean) => clean());
  };
  signal.addEventListener("abort", stop, { once: true });
  if (!renderer.getContext().getExtension("EXT_color_buffer_float")) throw new Error("Float render targets are not available");

  const [model, inkTexture, print] = await Promise.all([
    loadModel(setup.model, signal),
    loadPicture(setup.ink, signal),
    setup.print(),
  ]);
  if (signal.aborted) return;

  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  // The depth pass already hides what is behind, so nothing needs sorting.
  renderer.sortObjects = false;
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  const liveTexture = new THREE.CanvasTexture(print.canvas);
  for (const texture of [inkTexture, liveTexture]) {
    texture.anisotropy = 8;
    texture.colorSpace = THREE.NoColorSpace;
    cleanups.push(() => texture.dispose());
  }

  // ---- Light and shadow. Nothing that casts a shadow moves, so the map is drawn once.
  const sunCamera = new THREE.OrthographicCamera(-13, 13, 10, -10, 0.5, 40);
  sunCamera.position.set(...setup.sun.from);
  sunCamera.lookAt(0, 0, -3);
  sunCamera.updateMatrixWorld();
  const lightMatrix = sunCamera.projectionMatrix.clone().multiply(sunCamera.matrixWorldInverse);
  const shadowTarget = new THREE.WebGLRenderTarget(4096, 4096, { depthTexture: new THREE.DepthTexture(4096, 4096, THREE.UnsignedIntType) });
  cleanups.push(() => shadowTarget.dispose());
  const lamps = Array.from({ length: 5 }, (_, i) => {
    const lamp = setup.lamps[i];
    return lamp ? new THREE.Vector4(lamp[0], lamp[1], lamp[2], lamp[3] / Math.PI) : new THREE.Vector4(0, 99, 0, 0);
  });
  const toCell = (i: number) => new THREE.Vector4(...print.cells[i % print.cells.length]);

  const shared = {
    uView: { value: new THREE.Matrix4() },
    uLight: { value: lightMatrix },
    /** How far from the desk the campus has been built, in metres. */
    uBuilt: { value: 0 },
    uOrigin: { value: new THREE.Vector2(0.16, -0.25) },
    uTime: { value: 0 },
    uGlyphRow: { value: LETTER_ROW },
    uInk: { value: inkTexture },
    uLive: { value: liveTexture },
    uShadow: { value: shadowTarget.depthTexture },
    uCellA: { value: toCell(0) },
    uCellB: { value: toCell(1) },
    uCellMix: { value: 0 },
    uLamp: { value: lamps },
    uSunDirection: { value: new THREE.Vector3(...setup.sun.from).sub(new THREE.Vector3(0, 0, -3)).setLength(setup.sun.strength / Math.PI) },
    uAmbient: { value: new THREE.Vector2(setup.ambient / Math.PI, 0.66) },
    uScale: { value: 1 },
    uLampsOn: { value: 0 },
    uNight: { value: setup.night ? 1 : 0 },
  };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const depthScene = new THREE.Scene();
  const shadowScene = new THREE.Scene();
  const addMesh = (geometry: THREE.BufferGeometry, defines: Record<string, string>, range = 1, shadow = true) => {
    const uniforms = { ...shared, uRange: { value: range } };
    const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, defines, side: THREE.DoubleSide, depthFunc: THREE.EqualDepth, depthWrite: false });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    cleanups.push(() => geometry.dispose(), () => material.dispose());
    const addDepth = (to: THREE.Scene, extra: Record<string, string>, colorWrite: boolean) => {
      const depthMaterial = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: DEPTH_FRAGMENT, uniforms, defines: { ...defines, ...extra }, side: THREE.DoubleSide, colorWrite });
      const copy = new THREE.Mesh(geometry, depthMaterial);
      copy.frustumCulled = false;
      to.add(copy);
      cleanups.push(() => depthMaterial.dispose());
    };
    addDepth(depthScene, {}, false);
    if (shadow) addDepth(shadowScene, { SHADOW: "" }, true);
  };

  // ---- Geometry
  const { buffer, header, start } = model;
  for (const part of header.meshes) {
    const geometry = new THREE.BufferGeometry();
    const count = part.vertices;
    geometry.setAttribute("position", new THREE.BufferAttribute(new Int16Array(buffer, start + part.position, count * 3), 3, true));
    geometry.setAttribute("aNormal", new THREE.BufferAttribute(new Int8Array(buffer, start + part.normal, count * 4), 4, true));
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Uint16Array(buffer, start + part.uv, count * 2), 2, true));
    geometry.setAttribute("aColor", new THREE.BufferAttribute(new Uint8Array(buffer, start + part.color, count * 4), 4, true));
    geometry.setAttribute("aMeta", new THREE.BufferAttribute(new Uint8Array(buffer, start + part.meta, count * 4), 4, true));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(buffer, start + part.index, part.indices), 1));
    addMesh(geometry, {}, part.range);
  }
  const leaves = createLeaf();
  leaves.instanceCount = header.leaves;
  leaves.setAttribute("iPosition", new THREE.InstancedBufferAttribute(new Float32Array(buffer, start + header.leafPosition, header.leaves * 4), 4));
  leaves.setAttribute("iQuaternion", new THREE.InstancedBufferAttribute(new Int16Array(buffer, start + header.leafQuaternion, header.leaves * 4), 4, true));
  leaves.setAttribute("iSize", new THREE.InstancedBufferAttribute(new Float32Array(buffer, start + header.leafSize, header.leaves * 2), 2));
  leaves.setAttribute("iColor", new THREE.InstancedBufferAttribute(new Uint8Array(buffer, start + header.leafColor, header.leaves * 4), 4, true));
  addMesh(leaves, { LEAF: "" });

  // ---- Letter blocks that rise out of the microphone
  const blockCount = setup.night ? 0 : LETTERS.length;
  const blockPosition = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, blockCount) * 4), 4);
  const blockTurn = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, blockCount) * 4), 4);
  if (blockCount) {
    const cube = new RoundedBoxGeometry(1, 1, 1, 3, 0.09);
    const blocks = new THREE.InstancedBufferGeometry();
    blocks.setIndex(cube.index);
    for (const key of ["position", "normal", "uv"]) blocks.setAttribute(key, cube.getAttribute(key));
    blocks.instanceCount = blockCount;
    const color = new Float32Array(blockCount * 4);
    LETTERS.forEach((_, i) => {
      const rgb = new THREE.Color().setStyle(BLOCK_COLORS[i], THREE.LinearSRGBColorSpace);
      color.set([rgb.r, rgb.g, rgb.b, 0.8], i * 4);
    });
    blocks.setAttribute("iPosition", blockPosition);
    blocks.setAttribute("iQuaternion", blockTurn);
    blocks.setAttribute("iColor", new THREE.InstancedBufferAttribute(color, 4));
    blocks.setAttribute("iGlyph", new THREE.InstancedBufferAttribute(Float32Array.from(LETTERS.keys()), 1));
    addMesh(blocks, { TILE: "" }, 1, false);
  }
  const euler = new THREE.Euler();
  const quaternion = new THREE.Quaternion();
  const moveBlocks = (time: number, portrait: boolean) => {
    for (let i = 0; i < blockCount; i++) {
      const u = (((time - 1.6) * 0.045 + i / blockCount) % 1 + 1) % 1;
      const angle = u * 9.5 + 0.6;
      const reach = 0.1 + 1.15 * smooth(u * 1.4 - 0.2);
      const drift = portrait ? 0.5 : 3.1;
      const size = 0.56 * (1 - smooth(progress * 1.7)) * smooth(u * 5) * smooth((1 - u) * 7) * smooth((time - 1.6 - (1 - u) * 1.4) * 1.2);
      blockPosition.setXYZW(i, 0.16 + drift * Math.sqrt(u) + reach * Math.cos(angle), 1.72 + (portrait ? 3.6 : 4.5) * Math.pow(u, 1.35), -0.2 + reach * 0.75 * Math.sin(angle), Math.max(size, 0.0001));
      euler.set(0.35 * Math.sin(time * 0.7 + i * 1.9), 0.55 * Math.sin(time * 0.5 + i * 2.3), 0.28 * Math.sin(time * 0.6 + i));
      quaternion.setFromEuler(euler);
      blockTurn.setXYZW(i, quaternion.x, quaternion.y, quaternion.z, quaternion.w);
    }
    blockPosition.needsUpdate = true;
    blockTurn.needsUpdate = true;
  };

  // ---- Screen passes
  const buffers = new THREE.WebGLRenderTarget(4, 4, { count: 3, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const shape = buffers.textures[2];
  shape.type = THREE.HalfFloatType;
  shape.minFilter = shape.magFilter = THREE.NearestFilter;
  const glowTargets = Array.from({ length: 4 }, () => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }));
  cleanups.push(() => [buffers, ...glowTargets].forEach((target) => target.dispose()));
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const screenScene = new THREE.Scene().add(quad);
  const screenCamera = new THREE.Camera();
  const blur = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SCREEN_VERTEX, fragmentShader: BLUR_FRAGMENT, depthTest: false, uniforms: { uSource: { value: null as THREE.Texture | null }, uStep: { value: new THREE.Vector2() }, uPick: { value: 0 } } });
  const bursts = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -10, 0));
  const composite = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: SCREEN_VERTEX,
    fragmentShader: COMPOSITE_FRAGMENT,
    depthTest: false,
    uniforms: {
      uInkBuffer: { value: buffers.textures[0] },
      uColorBuffer: { value: buffers.textures[1] },
      uShapeBuffer: { value: shape },
      uGlowNear: { value: glowTargets[1].texture },
      uGlowWide: { value: glowTargets[3].texture },
      uPixel: { value: new THREE.Vector2() },
      uNight: shared.uNight,
      uScale: shared.uScale,
      uTime: shared.uTime,
      uAspect: { value: 1 },
      uBurst: { value: bursts },
    },
  });
  cleanups.push(() => quad.geometry.dispose(), () => blur.dispose(), () => composite.dispose());
  const drawScreen = (material: THREE.Material, target: THREE.WebGLRenderTarget | null) => {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(screenScene, screenCamera);
  };
  const drawGlow = () => {
    let source = buffers.textures[0];
    glowTargets.forEach((target, i) => {
      const spread = i < 2 ? 1.6 : 6;
      blur.uniforms.uSource.value = source;
      blur.uniforms.uPick.value = i === 0 ? 1 : 0;
      blur.uniforms.uStep.value.set(i % 2 ? 0 : spread / target.width, i % 2 ? spread / target.height : 0);
      drawScreen(blur, target);
      source = target.texture;
    });
  };

  // ---- Size. Resolution drops if the device can't keep up.
  let quality = 1;
  let aspect = 1;
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const small = Math.min(width, height) < 600;
    const ratio = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75, Math.sqrt(MAX_PIXELS / (width * height))) * quality;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    const w = canvas.width;
    const h = canvas.height;
    aspect = w / h;
    buffers.setSize(w, h);
    glowTargets.forEach((target) => target.setSize(Math.ceil(w / 5), Math.ceil(h / 5)));
    shared.uScale.value = Math.max(0.4, 0.253 * ratio);
    composite.uniforms.uPixel.value.set(1 / w, 1 / h);
    composite.uniforms.uAspect.value = aspect;
  };

  // ---- Camera
  const pointer = new THREE.Vector2();
  const eased = new THREE.Vector2();
  const eye = new THREE.Vector3();
  const target = new THREE.Vector3();
  let progress = -1;
  const readProgress = () => {
    const box = track.getBoundingClientRect();
    if (setup.night) return smooth(1 - box.top / innerHeight);
    return Math.max(0, Math.min(setup.shots.length - 1, -box.top / innerHeight));
  };
  const lens = (shot: Shot) => {
    const portrait = aspect < 1;
    // Tablets held upright see more of the campus than phones do.
    const width = portrait ? shot.width[1] * Math.max(1, aspect / 0.5) : shot.width[0] * Math.max(1, aspect / (shot.widest ?? Infinity));
    const height = width / aspect;
    const [right, up] = shot.place?.[portrait ? "portrait" : "landscape"] ?? [0, 0];
    return { width, height, x: -right * width, y: shot.floor === undefined ? -up * height : height - shot.floor };
  };
  const moveCamera = (time: number, delta: number) => {
    const goal = readProgress();
    progress = progress < 0 ? goal : progress + (goal - progress) * (1 - Math.exp(-delta * 7));
    eased.lerp(pointer, 1 - Math.exp(-delta * 3.5));
    const index = Math.min(setup.shots.length - 2, Math.floor(progress));
    const t = smooth((progress - index - 0.08) / 0.84);
    const from = setup.shots[index];
    const to = setup.shots[index + 1];
    const a = lens(from);
    const b = lens(to);
    eye.set(...from.eye).lerp(new THREE.Vector3(...to.eye), t);
    target.set(...from.target).lerp(new THREE.Vector3(...to.target), t);
    const distance = eye.distanceTo(target);
    eye.x += (eased.x * 0.085 + Math.sin(time * 0.23) * 0.02) * distance;
    eye.y = Math.max(0.5, eye.y - eased.y * 0.035 * distance + Math.sin(time * 0.31) * 0.004 * distance);
    camera.position.copy(eye);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const near = 0.15;
    const width = mix(a.width, b.width, t);
    const height = mix(a.height, b.height, t);
    const x = mix(a.x, b.x, t);
    const y = mix(a.y, b.y, t);
    camera.projectionMatrix.makePerspective((x - width) * near, (x + width) * near, (y + height) * near, (y - height) * near, near, 70);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    shared.uView.value.copy(camera.matrixWorldInverse);
  };

  // ---- Pointer
  const events: AddEventListenerOptions = { signal, passive: true };
  addEventListener("pointermove", (event) => {
    if (event.pointerType !== "touch") pointer.set((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1);
  }, events);
  // Clicking the night sky sets off a firework there.
  track.addEventListener("click", (event) => {
    if (!setup.night || (event.target as Element).closest("a, button")) return;
    const box = canvas.getBoundingClientRect();
    launch(clock, (event.clientX - box.left) / box.width, 1 - (event.clientY - box.top) / box.height);
  }, events);

  // ---- Fireworks
  let burstIndex = 0;
  let nextBurst = 3.2;
  const skyLine = track.querySelector("[data-sky-line]");
  const launch = (time: number, x = 0.3 + Math.random() * 0.66, y?: number) => {
    const reach = 0.07 + Math.random() * 0.045;
    // Left alone, they open just below the footer text so it stays readable.
    const box = canvas.getBoundingClientRect();
    const clear = skyLine ? 1 - (skyLine.getBoundingClientRect().bottom - box.top) / box.height : 0.7;
    bursts[burstIndex++ % bursts.length].set(x, y ?? clear - reach - 0.02 - Math.random() * 0.05, time, reach);
  };

  // ---- Shaders are compiled and pictures sent to the graphics chip before the first
  // draw, a piece at a time, so the page keeps scrolling while the scene gets ready.
  resize();
  const passes = new THREE.Scene().add(new THREE.Mesh(quad.geometry, blur), new THREE.Mesh(quad.geometry, composite));
  await Promise.all([
    renderer.compileAsync(shadowScene, sunCamera),
    renderer.compileAsync(depthScene, camera),
    renderer.compileAsync(scene, camera),
    renderer.compileAsync(passes, screenCamera),
  ]);
  for (const texture of [inkTexture, liveTexture]) {
    await nextFrame();
    if (signal.aborted) return;
    renderer.initTexture(texture);
  }
  await nextFrame();
  if (signal.aborted) return;

  // ---- Shadow map, drawn with the campus fully built
  shared.uBuilt.value = 1000;
  renderer.setRenderTarget(shadowTarget);
  renderer.clear();
  renderer.render(shadowScene, sunCamera);
  shared.uBuilt.value = setup.night ? 1000 : 0;

  let clock = 0;
  let last = 0;
  let visible = false;
  let counted = 0;
  let countedFor = 0;
  const render = (now: number) => {
    frame = 0;
    if (!visible || signal.aborted) return;
    const elapsed = last ? (now - last) / 1000 : 0.016;
    const delta = Math.min(0.05, elapsed);
    last = now;
    clock += delta;
    shared.uTime.value = clock;

    // The build finishes early if the visitor scrolls on before it is done.
    if (shared.uBuilt.value < 60) shared.uBuilt.value = progress > 0.4 ? 60 : 2.1 * clock * clock;
    moveCamera(clock, delta);
    moveBlocks(clock, aspect < 1);
    if (setup.night) {
      shared.uLampsOn.value = smooth((clock - 0.5) / 2.6);
      const turn = clock / 2.8;
      const current = Math.floor(turn);
      shared.uCellA.value = toCell(current);
      shared.uCellB.value = toCell(current + 1);
      shared.uCellMix.value = smooth((turn - current - 0.93) / 0.07);
      if (clock > nextBurst) {
        launch(clock);
        nextBurst = clock + 0.9 + Math.random() * 1.5;
      }
    }

    renderer.setRenderTarget(buffers);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(depthScene, camera);
    renderer.render(scene, camera);
    if (setup.night) drawGlow();
    drawScreen(composite, null);

    // One long gap is a hidden tab or a busy page, so it counts as a quarter second at most.
    countedFor += Math.min(0.25, elapsed);
    if (++counted >= 45 || (countedFor > 1 && counted >= 4)) {
      const next = nextQuality(quality, countedFor / counted);
      counted = countedFor = 0;
      if (next === null) {
        onSlow();
        stop();
        return;
      }
      if (next !== quality) {
        quality = next;
        resize();
      }
    }
    frame = requestAnimationFrame(render);
  };

  const resizer = new ResizeObserver(resize);
  resizer.observe(canvas);
  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = 0;
    if (visible && !frame) frame = requestAnimationFrame(render);
  });
  watcher.observe(canvas);
  cleanups.push(() => resizer.disconnect(), () => watcher.disconnect());
  canvas.addEventListener("webglcontextlost", onLost, { signal });
  onReady();
}
