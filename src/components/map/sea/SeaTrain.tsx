"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useContext, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { getAssetUrl, getBasicModelPath } from "@/lib/assets";
import { ModelErrorBoundary } from "../LayeredModel";
import { useWave1Settled } from "../modelLoading";
import { StoryArc } from "../storyArc";
import { NOISE_GLSL } from "./noise";
import { CAR_GAP, CARS, SEA_TRAIN_ARC, seaCircuit, trainAt, type Circuit } from "./seaRails";
import { seaTime } from "./seaTime";
import { createSeaMaterial } from "./useSeaMaterial";

/** Half the width of the strip of sea that a line takes: the rails, and the foam on both sides. */
const HALF = 9;

const fragment = /* glsl */ `
  uniform float uTime;
  /** Where the middle of the train is along the line, and how fast it goes, from 0 to 1. */
  uniform vec2 uTrain;
  uniform float uLength;
  varying vec2 vWorld;
  /** Across the strip, from 0 to 1, and along the line, in world units. */
  varying vec2 vUv;
  #include <fog_pars_fragment>
  ${NOISE_GLSL}

  float bar(float at, float half_, float soft) {
    return 1.0 - smoothstep(half_ - soft, half_ + soft, abs(at));
  }

  void main() {
    // The rails lie under the water, and only show around the train.
    float behind = uTrain.x - vUv.y;
    behind -= uLength * floor(behind / uLength + 0.5);
    float shown = 1.0 - smoothstep(70.0, 260.0, abs(behind));
    if (shown <= 0.0) discard;

    float across = (vUv.x - 0.5) * ${(HALF * 2).toFixed(1)};
    float pixel = max(fwidth(vUv.y), fwidth(across));
    float soft = clamp(pixel, 0.08, 3.0);
    // Two rails and the sleepers. From afar the sleepers melt into one soft band, or they would flicker.
    float bed = bar(across, 2.2, soft);
    float rails = bar(abs(across) - 1.35, 0.22 + pixel * 0.35, soft);
    float sleepers = mix(bar(fract(vUv.y / 3.2) - 0.5, 0.16, clamp(pixel / 3.2, 0.03, 0.5)), 0.34, smoothstep(0.5, 1.8, pixel)) * bed;
    // Now and then a swell goes over them.
    float dip = 0.72 + 0.28 * noise(vWorld * 0.05 + uTime * 0.12);
    float rail = max(rails * 0.85, sleepers * 0.6) * dip * shown;

    // What the paddle wheels stir up, along the train and behind it. Standing at a platform, nothing.
    float wake = smoothstep(-30.0, -18.0, behind) * (1.0 - smoothstep(20.0, 30.0 + 65.0 * uTrain.y, behind)) * uTrain.y;
    float spread = 2.9 + max(behind + 18.0, 0.0) * 0.05;
    float churn = noise(vec2(across * 0.7, vUv.y * 0.22 + uTime * 0.4)) * 0.6 + noise(vWorld * 0.9) * 0.4;
    float foam = wake * bar(abs(across) - spread * 0.8, spread * 0.5, 1.2) * smoothstep(0.34, 0.66, churn) * 0.8;

    float alpha = max(rail, foam);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(mix(vec3(0.84, 0.80, 0.68), vec3(0.95, 0.99, 1.0), foam / alpha), alpha);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** A strip lying on the water, all along the line. */
function strip({ path, length }: Circuit) {
  const steps = Math.ceil(length / 7);
  const [position, uv, index]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i <= steps; i++) {
    const [at, ahead] = [path.getPointAt(i / steps), path.getTangentAt(i / steps)];
    for (const side of [-1, 1]) {
      position.push(at.x - ahead.z * HALF * side, -0.82, at.z + ahead.x * HALF * side);
      uv.push((side + 1) / 2, (i / steps) * length);
    }
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/** A soft white ball, for the smoke. */
function drawPuff() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext("2d");
  if (pen) {
    const fade = pen.createRadialGradient(32, 32, 2, 32, 32, 31);
    fade.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    fade.addColorStop(0.55, "rgba(247, 251, 253, 0.6)");
    fade.addColorStop(1, "rgba(240, 248, 252, 0)");
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(canvas);
}

const PUFFS = 11;
/** Seconds that a puff of smoke lasts. */
const PUFF_LIFE = 5.5;
/** From the middle of the engine to its funnel, and how high that is. */
const FUNNEL = 5;
const FUNNEL_TOP = 8.6;
/** The ramps from the doors to the platform: two per coach, by how far they are from its middle (sea-train.blockout.py). */
const DOORS = [-3.74, 4.54];
const RAMP = { size: [1.9, 0.2, 3.2] as [number, number, number], color: "#96653c", height: 2.12, out: 3.7 };
const ENGINE = getBasicModelPath("/models/prop-train-engine.glb");
const COACH = getBasicModelPath("/models/prop-train-coach.glb");

function Train({ circuit, rails }: { circuit: Circuit; rails: THREE.ShaderMaterial }) {
  const engine = useGLTF(getAssetUrl(ENGINE)).scene;
  const coach = useGLTF(getAssetUrl(COACH)).scene;
  const cars = useMemo(() => [engine.clone(), ...Array.from({ length: CARS - 1 }, () => coach.clone())], [engine, coach]);
  const puff = useMemo(() => drawPuff(), []);
  useEffect(() => () => puff.dispose(), [puff]);
  const ramps = useRef<(THREE.Mesh | null)[]>([]);
  const smoke = useRef<THREE.Group>(null);
  const [at, ahead] = useMemo(() => [new THREE.Vector3(), new THREE.Vector3()], []);

  useFrame(() => {
    const clock = seaTime.value;
    const { path, length } = circuit;
    const { head, speed, open, side } = trainAt(clock, circuit);
    const along = (distance: number) => ((distance + length) % length) / length;

    cars.forEach((car, i) => {
      const place = along(head - i * CAR_GAP);
      path.getPointAt(place, at);
      path.getTangentAt(place, ahead);
      // It rides on the water, not on solid ground. Moored to a platform, it hardly moves.
      const sway = 0.15 + 0.85 * speed;
      car.position.set(at.x, 0.2 * sway * Math.sin(clock * 1.3 + i * 0.9), at.z);
      car.rotation.set(0, Math.atan2(-ahead.z, ahead.x), 0.01 * sway * Math.sin(clock * 1.1 + i));
    });
    // Looking ahead, along x, the left is towards -z.
    const hand = side === "left" ? -1 : 1;
    for (const ramp of ramps.current) {
      if (!ramp) continue;
      ramp.visible = open > 0;
      ramp.position.setY(RAMP.height + 1.1 * (1 - open)).setZ(hand * (RAMP.out - 1.1 * (1 - open)));
      ramp.rotation.x = hand * (1 - open) * -1.35;
    }
    rails.uniforms.uTrain.value.set(head - CAR_GAP * 1.5, speed);

    // Every puff stays where the funnel was when it came out, and the wind takes it from there.
    smoke.current?.children.forEach((child, i) => {
      const cloud = child as THREE.Sprite;
      const age = (clock / PUFF_LIFE + i / PUFFS) % 1;
      const then = trainAt(clock - age * PUFF_LIFE, circuit);
      path.getPointAt(along(then.head + FUNNEL), at);
      cloud.position.set(at.x + age * 7 + Math.sin(i * 2.4) * age * 3, FUNNEL_TOP + age * 15, at.z - age * 4);
      cloud.scale.setScalar(2.6 + age * 10);
      // Pulling, it puffs hard; at a platform it only simmers.
      cloud.material.opacity = Math.min(1, age * 9) * (1 - age) * (0.35 + 0.5 * then.speed);
    });
  });

  return (
    <>
      {cars.map((car, i) => (
        <primitive key={i} object={car}>
          {i > 0 &&
            DOORS.map((x, door) => (
              <mesh
                key={x}
                ref={(ramp: THREE.Mesh | null) => {
                  ramps.current[(i - 1) * DOORS.length + door] = ramp;
                }}
                position={[x, 0, 0]}
                visible={false}
                raycast={() => null}
              >
                <boxGeometry args={RAMP.size} />
                <meshToonMaterial color={RAMP.color} />
              </mesh>
            ))}
        </primitive>
      ))}
      <group ref={smoke}>
        {Array.from({ length: PUFFS }, (_, i) => (
          <sprite key={i} renderOrder={6} raycast={() => null}>
            <spriteMaterial map={puff} transparent depthWrite={false} />
          </sprite>
        ))}
      </group>
    </>
  );
}

function Railway() {
  const circuit = useMemo(() => seaCircuit(), []);
  const geometry = useMemo(() => strip(circuit), [circuit]);
  const rails = useMemo(
    () => createSeaMaterial({ fragment, values: { uTrain: new THREE.Vector2(), uLength: circuit.length }, haze: true }),
    [circuit],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => rails.dispose(), [rails]);

  return (
    <>
      <mesh geometry={geometry} material={rails} renderOrder={1} raycast={() => null} />
      <ModelErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <Train circuit={circuit} rails={rails} />
        </Suspense>
      </ModelErrorBoundary>
    </>
  );
}

/**
 * The sea train: one train, going round the islands that the rails link (seaRails.ts) and stopping at a platform in each,
 * from the arc in which the story gets there. The rails only show around it: the sea stays clean. Engine and coach are
 * models of their own, "prop-" in 3d/ (docs repo). They come after the islands (modelLoading.ts).
 */
export function SeaTrain() {
  const running = useContext(StoryArc) >= SEA_TRAIN_ARC;
  return useWave1Settled() && running ? <Railway /> : null;
}
