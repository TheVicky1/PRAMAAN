"use client";

// The hanging badge: a card on a lanyard with rope physics. The card faces
// are 2D canvases (see badge-painter.ts) used as textures.

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import {
  BallCollider,
  CuboidCollider,
  Physics,
  RigidBody,
  useRopeJoint,
  useSphericalJoint,
  type RapierRigidBody,
} from "@react-three/rapier";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  BADGE_H,
  BADGE_W,
  INK,
  paintBadgeBack,
  paintBadgeFront,
  type BadgeFonts,
  type Phase,
} from "./badge-painter";
import type { SampleHolder } from "./content";

const CARD_W = 2.1;
const CARD_H = (CARD_W * BADGE_H) / BADGE_W;
const CARD_D = 0.03;
const CARD_R = (CARD_W * 44) / BADGE_W;
const SEGMENTS = 28;
const BAND_HALF_WIDTH = 0.07;

interface SceneProps {
  phase: Phase;
  holder: SampleHolder;
  fonts: BadgeFonts;
  // True while the stage is scrolled out of view: physics and drawing stop.
  paused?: boolean;
  // Called once the physics world is running and the first frame is drawn.
  onReady?: () => void;
}

function useFaceTexture() {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = BADGE_W;
    canvas.height = BADGE_H;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return { canvas, texture };
  }, []);
}

function Lanyard({ phase, holder, fonts, onReady }: Omit<SceneProps, "paused">) {
  const announced = useRef(false);
  const fixed = useRef<RapierRigidBody>(null!);
  const j1 = useRef<RapierRigidBody>(null!);
  const j2 = useRef<RapierRigidBody>(null!);
  const j3 = useRef<RapierRigidBody>(null!);
  const card = useRef<RapierRigidBody>(null!);
  const flip = useRef<THREE.Group>(null!);
  const band = useRef<THREE.Mesh>(null!);

  const front = useFaceTexture();
  const back = useFaceTexture();
  const [drag, setDrag] = useState<THREE.Vector3 | null>(null);
  const [hovered, setHovered] = useState(false);
  const { camera, gl } = useThree();

  const scratch = useMemo(
    () => ({
      vec: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
      side: new THREE.Vector3(),
      view: new THREE.Vector3(0, 0, 1),
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
      ]),
    }),
    []
  );

  // Card body with the same corner radius as the painted faces.
  const bodyGeometry = useMemo(() => {
    const w = CARD_W / 2;
    const h = CARD_H / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-w + CARD_R, -h);
    shape.lineTo(w - CARD_R, -h);
    shape.quadraticCurveTo(w, -h, w, -h + CARD_R);
    shape.lineTo(w, h - CARD_R);
    shape.quadraticCurveTo(w, h, w - CARD_R, h);
    shape.lineTo(-w + CARD_R, h);
    shape.quadraticCurveTo(-w, h, -w, h - CARD_R);
    shape.lineTo(-w, -h + CARD_R);
    shape.quadraticCurveTo(-w, -h, -w + CARD_R, -h);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: CARD_D, bevelEnabled: false, curveSegments: 10 });
    geometry.translate(0, 0, -CARD_D / 2);
    return geometry;
  }, []);

  const bandGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array((SEGMENTS + 1) * 2 * 3);
    const index: number[] = [];
    for (let i = 0; i < SEGMENTS; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(index);
    return geometry;
  }, []);

  useRopeJoint(fixed, j1, [[0, 0, 0], [0, 0, 0], 1]);
  useRopeJoint(j1, j2, [[0, 0, 0], [0, 0, 0], 1]);
  useRopeJoint(j2, j3, [[0, 0, 0], [0, 0, 0], 1]);
  useSphericalJoint(j3, card, [[0, 0, 0], [0, CARD_H / 2 + 0.12, 0]]);

  // Repaint the faces when what they show changes. Fonts for a script load
  // on first use, so wait for them before drawing.
  useEffect(() => {
    let cancelled = false;
    const paint = () => {
      if (cancelled) return;
      const state = { phase, holder, fonts, time: 0 };
      const f = front.canvas.getContext("2d");
      const b = back.canvas.getContext("2d");
      if (f) paintBadgeFront(f, state);
      if (b) paintBadgeBack(b, state);
      front.texture.needsUpdate = true;
      back.texture.needsUpdate = true;
    };
    paint();
    Promise.all([
      document.fonts.load(`600 40px ${fonts.latin}`, "Aa"),
      document.fonts.load(`600 40px ${fonts.native}`, holder.nameNative),
    ]).then(paint, paint);
    return () => {
      cancelled = true;
    };
  }, [phase, holder, fonts, front, back]);

  useEffect(() => {
    gl.domElement.style.cursor = drag ? "grabbing" : hovered ? "grab" : "auto";
    return () => {
      gl.domElement.style.cursor = "auto";
    };
  }, [drag, hovered, gl]);

  useFrame((state, delta) => {
    if (!fixed.current || !card.current) return;
    if (!announced.current) {
      announced.current = true;
      onReady?.();
    }

    if (drag) {
      scratch.vec.set(state.pointer.x, state.pointer.y, 0.5).unproject(camera);
      scratch.dir.copy(scratch.vec).sub(camera.position).normalize();
      scratch.vec.add(scratch.dir.multiplyScalar(camera.position.length()));
      for (const body of [card, j1, j2, j3, fixed]) body.current?.wakeUp();
      card.current.setNextKinematicTranslation({
        x: scratch.vec.x - drag.x,
        y: scratch.vec.y - drag.y,
        z: scratch.vec.z - drag.z,
      });
    }

    // Lanyard ribbon through the four rope points.
    const pts = scratch.curve.points;
    pts[0].copy(j3.current.translation() as THREE.Vector3);
    pts[1].copy(j2.current.translation() as THREE.Vector3);
    pts[2].copy(j1.current.translation() as THREE.Vector3);
    pts[3].copy(fixed.current.translation() as THREE.Vector3);
    const attr = bandGeometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS;
      scratch.curve.getPoint(t, scratch.vec);
      scratch.curve.getTangent(t, scratch.tangent);
      scratch.side.crossVectors(scratch.tangent, scratch.view).normalize().multiplyScalar(BAND_HALF_WIDTH);
      attr.setXYZ(i * 2, scratch.vec.x - scratch.side.x, scratch.vec.y - scratch.side.y, scratch.vec.z);
      attr.setXYZ(i * 2 + 1, scratch.vec.x + scratch.side.x, scratch.vec.y + scratch.side.y, scratch.vec.z);
    }
    attr.needsUpdate = true;
    bandGeometry.computeBoundingSphere();

    // Ease the card back to face the camera.
    // Skipped once the card is asleep or already facing forward, so a badge
    // at rest is not woken on every frame.
    const correction = card.current.rotation().y * 0.25;
    if (!card.current.isSleeping() && Math.abs(correction) > 1e-3) {
      const ang = card.current.angvel();
      card.current.setAngvel({ x: ang.x, y: ang.y - correction, z: ang.z }, true);
    }

    // Step 6 turns the badge over to show the share image.
    const target = phase === 5 ? Math.PI : 0;
    flip.current.rotation.y = THREE.MathUtils.damp(flip.current.rotation.y, target, 5, delta);

    // The waveform in step 2 is the only face that animates.
    if (phase === 1) {
      const ctx = front.canvas.getContext("2d");
      if (ctx) {
        paintBadgeFront(ctx, { phase, holder, fonts, time: state.clock.elapsedTime });
        front.texture.needsUpdate = true;
      }
    }
  });

  const segment = { canSleep: true, angularDamping: 2, linearDamping: 2 } as const;

  return (
    <>
      <group position={[0, 4.3, 0]}>
        <RigidBody ref={fixed} type="fixed" {...segment} />
        <RigidBody ref={j1} position={[0.5, 0, 0]} {...segment}>
          <BallCollider args={[0.1]} />
        </RigidBody>
        <RigidBody ref={j2} position={[1, 0, 0]} {...segment}>
          <BallCollider args={[0.1]} />
        </RigidBody>
        <RigidBody ref={j3} position={[1.5, 0, 0]} {...segment}>
          <BallCollider args={[0.1]} />
        </RigidBody>
        <RigidBody
          ref={card}
          position={[2, 0, 0]}
          type={drag ? "kinematicPosition" : "dynamic"}
          {...segment}
        >
          <CuboidCollider args={[CARD_W / 2, CARD_H / 2, 0.02]} />
          <group
            ref={flip}
            onPointerOver={() => setHovered(true)}
            onPointerOut={() => setHovered(false)}
            onPointerDown={(e) => {
              // Dragging is for mouse and pen. On touch the page must scroll.
              if (e.pointerType === "touch") {
                card.current.applyImpulse({ x: (Math.random() - 0.5) * 6, y: 0, z: -4 }, true);
                return;
              }
              (e.target as Element).setPointerCapture(e.pointerId);
              setDrag(new THREE.Vector3().copy(e.point).sub(card.current.translation() as THREE.Vector3));
            }}
            onPointerUp={(e) => {
              (e.target as Element).releasePointerCapture?.(e.pointerId);
              setDrag(null);
            }}
            // A drag can also end without a pointer-up: the browser takes the
            // pointer for a gesture, or the capture is lost.
            onPointerCancel={() => setDrag(null)}
            onLostPointerCapture={() => setDrag(null)}
          >
            <mesh geometry={bodyGeometry}>
              <meshStandardMaterial color="#dfe3ec" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0, CARD_D / 2 + 0.002]}>
              <planeGeometry args={[CARD_W, CARD_H]} />
              <meshBasicMaterial map={front.texture} transparent toneMapped={false} />
            </mesh>
            <mesh position={[0, 0, -CARD_D / 2 - 0.002]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[CARD_W, CARD_H]} />
              <meshBasicMaterial map={back.texture} transparent toneMapped={false} />
            </mesh>
            {/* Metal clip */}
            <mesh position={[0, CARD_H / 2 + 0.06, 0]}>
              <boxGeometry args={[0.22, 0.14, 0.05]} />
              <meshStandardMaterial color="#b9bfcc" metalness={0.9} roughness={0.25} />
            </mesh>
          </group>
        </RigidBody>
      </group>
      <mesh ref={band} geometry={bandGeometry} frustumCulled={false}>
        <meshStandardMaterial color={INK} side={THREE.DoubleSide} roughness={0.8} />
      </mesh>
    </>
  );
}

export default function BadgeScene({ paused = false, ...props }: SceneProps) {
  return (
    <Canvas
      flat
      frameloop={paused ? "never" : "always"}
      camera={{ position: [0, 0, 13], fov: 25 }}
      dpr={[1, 2]}
      gl={{ alpha: true, antialias: true }}
      style={{ touchAction: "pan-y" }}
      aria-hidden="true"
    >
      <ambientLight intensity={2.9} />
      <Physics gravity={[0, -40, 0]} timeStep={1 / 60} paused={paused}>
        <Lanyard {...props} />
      </Physics>
      <Environment resolution={128} environmentIntensity={0.25}>
        <Lightformer intensity={2.2} color="white" position={[0, -1, 5]} rotation={[0, 0, Math.PI / 3]} scale={[100, 0.1, 1]} />
        <Lightformer intensity={3} color="white" position={[-1, -1, 1]} rotation={[0, 0, Math.PI / 3]} scale={[100, 0.1, 1]} />
        <Lightformer intensity={3} color="white" position={[1, 1, 1]} rotation={[0, 0, Math.PI / 3]} scale={[100, 0.1, 1]} />
        <Lightformer intensity={8} color="white" position={[-10, 0, 14]} rotation={[0, Math.PI / 2, Math.PI / 3]} scale={[100, 10, 1]} />
      </Environment>
    </Canvas>
  );
}
