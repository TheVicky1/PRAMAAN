"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

const VERTEX = `attribute vec2 p; varying vec2 uv;
void main() { uv = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

// Shifts each point of the drawing by its depth, so near things move more than far ones.
const FRAGMENT = `precision highp float;
varying vec2 uv; uniform sampler2D art, depth; uniform vec2 view; uniform float lamps;
void main() {
  vec2 base = (uv - 0.5) * 0.98 + 0.5;
  vec2 at = base;
  for (int i = 0; i < 6; i++) at = base + view * (texture2D(depth, at).r - 0.7);
  vec3 colour = texture2D(art, at).rgb;
  float lit = texture2D(depth, at).g;
  vec3 unlit = vec3(0.10, 0.11, 0.30) + dot(colour, vec3(0.3, 0.5, 0.2)) * vec3(0.13, 0.15, 0.24);
  gl_FragColor = vec4(mix(colour, unlit, lit * (1.0 - lamps)), 1.0);
}`;

function createProgram(gl: WebGLRenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

const SCENES = {
  day: {
    art: "/art/campus-day.webp",
    depth: "/art/campus-depth.webp",
    height: 1152,
    alt: "Engraved drawing of a hackathon registration counter on a modern Indian university campus, with lanyards, name badges, a microphone and a laptop under a lit event truss, between a glass classroom wing, a brick auditorium, a computing tower and a bicycle under a tree",
  },
  closing: {
    art: "/art/campus-closing.webp",
    depth: "/art/campus-closing-depth.webp",
    height: 1037,
    alt: "Engraved drawing of the campus on the last night of the hackathon: an open-air stage with a screen reading फिर मिलेंगे, see you again, empty chairs with lanyards left on them, a chai kiosk, string lights and laptops on concrete steps",
  },
} as const;
const WIDTH = 2880;

/**
 * An engraved drawing given real depth with a depth map. It turns slightly with the
 * pointer and with scrolling. Without WebGL, or with reduced motion, the still image shows.
 */
export function SketchScene({ scene, sizes }: { scene: keyof typeof SCENES; sizes: string }) {
  const { art, depth: depthMap, height, alt } = SCENES[scene];
  const frameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const frame = frameRef.current;
    const image = imageRef.current;
    const canvas = canvasRef.current;
    if (!frame || !image || !canvas) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let disposed = false;
    let raf = 0;
    let visible = false;
    let ready = false;
    let lamps = scene === "closing" ? 0 : 1;
    let view = { x: 0, y: 0 };
    const pointer = { x: 0, y: 0 };
    const listeners = new AbortController();
    const { signal } = listeners;
    const gl = canvas.getContext("webgl", { antialias: false });
    if (!gl) return;

    const draw = (viewUniform: WebGLUniformLocation | null, lampUniform: WebGLUniformLocation | null) => {
      raf = 0;
      if (disposed || !visible) return;
      const box = frame.getBoundingClientRect();
      const scroll = (box.top + box.height / 2) / innerHeight - 0.5;
      const target = { x: pointer.x * 0.016, y: pointer.y * 0.007 + Math.max(-1, Math.min(1, scroll)) * 0.03 };
      view = { x: view.x + (target.x - view.x) * 0.07, y: view.y + (target.y - view.y) * 0.07 };
      // The lamps come on once enough of the building is in view.
      if (box.top + box.height * 0.6 < innerHeight) lamps = Math.min(1, lamps + 0.014);
      gl.uniform2f(viewUniform, view.x, view.y);
      gl.uniform1f(lampUniform, lamps * lamps * (3 - 2 * lamps));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const moving = Math.abs(target.x - view.x) + Math.abs(target.y - view.y) > 0.00004;
      if (moving || (lamps > 0 && lamps < 1)) wake();
    };
    let frameCallback = () => {};
    const wake = () => {
      if (ready && visible && !raf) raf = requestAnimationFrame(frameCallback);
    };

    const start = async () => {
      const depth = new window.Image();
      depth.src = depthMap;
      await Promise.all([image.decode(), depth.decode()]);
      if (disposed) return;
      const program = createProgram(gl);
      if (!program) return;
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, "p");
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      [image, depth].forEach((source, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
        for (const [key, value] of [
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
          [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ]) gl.texParameteri(gl.TEXTURE_2D, key, value);
        gl.uniform1i(gl.getUniformLocation(program, unit ? "depth" : "art"), unit);
      });
      const viewUniform = gl.getUniformLocation(program, "view");
      const lampUniform = gl.getUniformLocation(program, "lamps");
      frameCallback = () => draw(viewUniform, lampUniform);

      const resize = () => {
        canvas.width = Math.min(image.naturalWidth, Math.round(frame.clientWidth * devicePixelRatio));
        canvas.height = Math.round((canvas.width * frame.clientHeight) / frame.clientWidth);
        gl.viewport(0, 0, canvas.width, canvas.height);
        wake();
      };
      ready = true;
      resize();
      addEventListener("resize", resize, { signal });
      canvas.dataset.ready = "true";
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    observer.observe(frame);
    addEventListener("scroll", wake, { signal, passive: true });
    addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType === "touch") return;
        pointer.x = (event.clientX / innerWidth) * 2 - 1;
        pointer.y = (event.clientY / innerHeight) * 2 - 1;
        wake();
      },
      { signal, passive: true }
    );
    canvas.addEventListener("webglcontextlost", () => delete canvas.dataset.ready, { signal });
    // If the drawing can't be decoded, the still image simply stays in place.
    start().catch(() => {});

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      listeners.abort();
    };
  }, [scene, depthMap]);

  return (
    <div ref={frameRef} style={{ aspectRatio: `${WIDTH} / ${height}` }} className={`relative w-full ${scene === "day" ? "sketch-draw" : ""}`}>
      <Image
        ref={imageRef}
        src={art}
        alt={alt}
        width={WIDTH}
        height={height}
        sizes={sizes}
        quality={90}
        priority={scene === "day"}
        className="absolute inset-0 size-full"
      />
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full opacity-0 data-ready:opacity-100" />
    </div>
  );
}
