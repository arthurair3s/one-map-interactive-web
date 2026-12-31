import * as THREE from "three";
import { NOISE_GLSL } from "../sea/noise";
import { createSeaMaterial } from "../sea/useSeaMaterial";
import { SLOPE_RANGE } from "./drawPuffs";
import { farthestFirst, heapUp, readPuffs, type Sprite } from "./puffs";
import { puffTexture } from "./puffTexture";

/** Every sprite faces the camera, and breathes a little. `at` and `size` come in the model's units: in the modal it's resized. */
const puffVertex = /* glsl */ `
  #include <fog_pars_vertex>
  uniform float uTime;
  attribute vec4 at;
  attribute vec4 size;
  attribute vec2 tone;
  varying vec2 vPicture;
  varying vec2 vOut;
  varying vec2 vTurn;
  varying vec3 vTone;

  void main() {
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    float grown = length(modelMatrix[0].xyz);
    float breath = 1.0 + 0.035 * sin(uTime * 0.35 + at.x * 0.31 + at.z * 0.17);

    vOut = position.xy;
    vTurn = vec2(cos(size.z), sin(size.z));
    // Seen from above it's as deep as it's wide; from the side, only as tall as it is.
    float seen = length(vec2(size.x * sqrt(max(0.0, 1.0 - up.y * up.y)), size.y * up.y));
    vec4 world = modelMatrix * vec4(at.xyz, 1.0);
    world.xyz += (right * position.x * size.x + up * position.y * seen) * grown * breath;

    vec2 inside = mat2(vTurn.x, vTurn.y, -vTurn.y, vTurn.x) * position.xy * 0.94;
    vPicture = (vec2(mod(at.w, 2.0), floor(at.w / 2.0)) + inside * 0.5 + 0.5) * 0.5;
    vTone = vec3(tone, size.w);
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    // A little nearer than its middle, as something round is. Not by much, or it'd hide the houses behind it.
    vec4 front = projectionMatrix * (mvPosition + vec4(0.0, 0.0, min(size.x * 0.2, 4.0) * grown, 0.0));
    gl_Position.z = front.z / front.w * gl_Position.w;
    #include <fog_vertex>
  }
`;

const puffFragment = /* glsl */ `
  uniform sampler2D uPuffs;
  uniform vec3 uLight;
  uniform vec3 uShade;
  uniform vec3 uAsh;
  uniform vec3 uSoot;
  varying vec2 vPicture;
  varying vec2 vOut;
  varying vec2 vTurn;
  /** How high in the cloud it is, how burned, and how much it hides. */
  varying vec3 vTone;
  #include <fog_pars_fragment>

  void main() {
    vec4 puff = texture2D(uPuffs, vPicture);
    float alpha = smoothstep(0.16, 0.52, puff.b) * vTone.z;
    if (alpha < 0.01) discard;

    // Lit from above and a bit to the right, like the models: the side that leans that way is bright.
    vec2 lean = mat2(vTurn.x, -vTurn.y, vTurn.y, vTurn.x) * (puff.rg - 0.5) * ${(2 * SLOPE_RANGE).toFixed(2)};
    float light = 0.5 + vOut.y * 0.42 + vOut.x * 0.14 + dot(lean, vec2(0.5, 0.85)) * 4.6 + vTone.x * 0.24;
    vec3 color = mix(mix(uShade, uSoot, vTone.y), mix(uLight, uAsh, vTone.y), clamp(light, 0.0, 1.0));
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

const floorVertex = /* glsl */ `
  #include <fog_pars_vertex>
  /** From the file's own scale (readPuffs) to the model's units. */
  uniform mat4 uPlace;
  varying vec3 vAt;

  void main() {
    vAt = (uPlace * vec4(position, 1.0)).xyz;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    // As if it were further down: it'd cut the lumps that rest on it in a straight line. What stands on it doesn't notice.
    float grown = length(modelMatrix[0].xyz) / length(uPlace[0].xyz);
    vec4 below = projectionMatrix * (mvPosition - vec4(0.0, 0.0, 18.0 * grown, 0.0));
    gl_Position.z = below.z / below.w * gl_Position.w;
    #include <fog_vertex>
  }
`;

/** Cloud to walk on: solid, but with no edges of its own, only broad light and shade. */
const floorFragment = /* glsl */ `
  uniform vec3 uLight;
  uniform vec3 uShade;
  varying vec3 vAt;
  #include <fog_pars_fragment>
  ${NOISE_GLSL}

  void main() {
    vec3 across = cross(dFdx(vAt), dFdy(vAt));
    float flatness = abs(across.y) / max(length(across), 0.0001);
    float wide = fbm(vAt.xz * 0.022);
    float slope = noise(vAt.xz * 0.05 + 9.0) - noise((vAt.xz + vec2(5.0, 7.0)) * 0.05 + 9.0);
    float light = 0.84 + (wide - 0.47) * 0.6 + slope * 0.5 - (1.0 - flatness) * 0.45;
    gl_FragColor = vec4(mix(uShade, uLight, clamp(light, 0.0, 1.0)), 1.0);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

const LIGHT = "#fdfeff";
const SHADE = "#8fb3d9";

/** Shared by every cloud of the sky, and kept for the whole session. */
let puffs: THREE.ShaderMaterial | null = null;
const puffMaterial = () =>
  (puffs ??= createSeaMaterial({
    vertex: puffVertex,
    fragment: puffFragment,
    values: {
      uPuffs: puffTexture(),
      uLight: new THREE.Color(LIGHT),
      uShade: new THREE.Color(SHADE),
      uAsh: new THREE.Color("#9ea3ad"),
      uSoot: new THREE.Color("#4c515e"),
    },
    haze: true,
  }));

let floor: THREE.ShaderMaterial | null = null;
function floorMaterial() {
  if (floor) return floor;

  floor = createSeaMaterial({
    vertex: floorVertex,
    fragment: floorFragment,
    values: { uLight: new THREE.Color(LIGHT), uShade: new THREE.Color(SHADE), uPlace: new THREE.Matrix4() },
    haze: true,
    solid: true,
  });
  // A road of cloud is seen from below too.
  floor.side = THREE.DoubleSide;
  return floor;
}

/** The material is shared, so each floor says where it is right before it's drawn. */
function placeFloor(this: THREE.Object3D) {
  this.updateMatrix();
  floorMaterial().uniforms.uPlace.value.copy(this.matrix);
  floorMaterial().uniformsNeedUpdate = true;
}

const QUAD = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
/** From how far below the ground of the cloud to how far above it the light grows, in the model's units. */
const LIT = { from: -110, to: 20 };
/** How much the camera may turn before the sprites need a new order: the cosine of some 2 degrees. */
const SAME_VIEW = 0.9994;

/** The sprites of one model. They're put in order when the camera turns, which on the map is never. */
function spritesOf(sprites: Sprite[]) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(QUAD, 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const [at, size, tone] = [4, 4, 2].map((items) => new THREE.InstancedBufferAttribute(new Float32Array(sprites.length * items), items));
  geometry.setAttribute("at", at);
  geometry.setAttribute("size", size);
  geometry.setAttribute("tone", tone);
  geometry.instanceCount = sprites.length;

  const reach = new THREE.Box3();
  for (const { x, y, z, radius } of sprites) reach.expandByPoint(new THREE.Vector3(x, y, z).subScalar(radius)).expandByPoint(new THREE.Vector3(x, y, z).addScalar(radius));
  geometry.boundingBox = reach;
  geometry.boundingSphere = reach.getBoundingSphere(new THREE.Sphere());

  const mesh = new THREE.Mesh(geometry, puffMaterial());
  const sortedFor = new THREE.Vector3();
  const look = new THREE.Vector3();
  const spin = new THREE.Quaternion();

  mesh.name = "puffs";
  // Over the waves and the running water, under the names.
  mesh.renderOrder = 4;
  mesh.raycast = () => null;
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    camera.getWorldDirection(look).applyQuaternion(mesh.getWorldQuaternion(spin).invert());
    if (look.dot(sortedFor) > SAME_VIEW) return;

    sortedFor.copy(look);
    farthestFirst(sprites, look).forEach((from, i) => {
      const { x, y, z, radius, tall, dark, picture, turn, opacity } = sprites[from];
      at.setXYZW(i, x, y, z, picture);
      size.setXYZW(i, radius, tall, turn, opacity);
      tone.setXY(i, THREE.MathUtils.smoothstep(y, LIT.from, LIT.to), dark);
    });
    at.needsUpdate = size.needsUpdate = tone.needsUpdate = true;
  };
  return mesh;
}

/**
 * Clouds a model brings along, made soft: "mist", the ones it stands on, gets its own light, and "puffs", which
 * only says where the lumps are (puffs.ts), becomes the lumps. In place, inside the model, so they're resized and
 * replaced with it. Returns what frees them, or null when the model has none.
 */
export function dressClouds(model: THREE.Object3D): (() => void) | null {
  const mist = model.getObjectByName("mist") as THREE.Mesh | undefined;
  if (mist) {
    mist.material = floorMaterial();
    mist.onBeforeRender = placeFloor;
  }

  const marks = model.getObjectByName("puffs") as THREE.Mesh | undefined;
  if (!marks?.parent) return null;

  marks.updateMatrix();
  const soft = spritesOf(heapUp(readPuffs(marks.geometry, marks.matrix)));
  marks.parent.add(soft);
  marks.removeFromParent();
  return () => soft.geometry.dispose();
}
