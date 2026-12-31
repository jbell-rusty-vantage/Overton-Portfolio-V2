/* Standing blades of grass round the visitor's feet. One patch of tufts is drawn; each
   tuft belongs to a repeating plot, so as the visitor walks the ones left behind come up
   ahead and the lawn seems to be planted everywhere. Farther off the photographed lawn
   carries on alone. */
import * as THREE from "three";
import { seeded, type Tier } from "../kit";
import { CELL } from "./surfaces";
import { DRIVE, OUTBUILDINGS, beds, gravel, hedges } from "./plan";

/** How wide the planted plot is, in metres, and how many tufts stand in it. */
const PLOTS = { high: { plot: 19, count: 15000 }, low: { plot: 9, count: 4200 } };

/** Where grass grows: white on the plan, black on gravel, beds, hedges and floors. */
function lawnMask(rect: { x0: number; z0: number; size: number }, blocked: (x: number, z: number) => boolean) {
  const n = 1024,
    k = n / rect.size;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, n, n);
  ctx.fillStyle = "#000";
  const clear = (x0: number, x1: number, z0: number, z1: number, pad: number) =>
    ctx.fillRect((x0 - pad - rect.x0) * k, (z0 - pad - rect.z0) * k, (x1 - x0 + pad * 2) * k, (z1 - z0 + pad * 2) * k);
  for (const [x0, x1, z0, z1] of [...gravel, ...beds]) clear(x0, x1, z0, z1, 0.14);
  for (const o of [...hedges, ...OUTBUILDINGS]) clear(o.x0, o.x1, o.z0, o.z1, 0.05);
  ctx.beginPath();
  ctx.ellipse((DRIVE.cx - rect.x0) * k, (DRIVE.cz - rect.z0) * k, (DRIVE.rx + 0.18) * k, (DRIVE.rz + 0.18) * k, 0, 0, 7);
  ctx.ellipse((DRIVE.cx - rect.x0) * k, (DRIVE.cz - rect.z0) * k, (DRIVE.irx - 0.18) * k, (DRIVE.irz - 0.18) * k, 0, 0, 7);
  ctx.fill("evenodd");
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = rect.x0 + i / k,
        z = rect.z0 + j / k;
      if (Math.abs(x) < 12 && z > -32 && z < 7 && blocked(x, z)) ctx.fillRect(i, j, 1, 1);
    }
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  return t;
}

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];
export type Turf = {
  mesh: THREE.Mesh;
  material: THREE.MeshLambertMaterial;
  follow(eye: THREE.Vector3): void;
  place(shader: Shader): void;
};
export function raiseTurf(o: {
  tier: Tier;
  atlas: THREE.Texture;
  scene: THREE.Object3D;
  rect: { x0: number; z0: number; size: number };
  blocked: (x: number, z: number) => boolean;
}): Turf {
  const { plot, count } = PLOTS[o.tier];
  const rand = seeded(1789);
  const g = new THREE.InstancedBufferGeometry();
  const [cx, cy] = CELL.grass,
    e = 0.02;
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  for (let card = 0; card < 2; card++) {
    const a = (card * Math.PI) / 2;
    for (const [s, t] of [
      [-0.5, 0],
      [0.5, 0],
      [0.5, 1],
      [-0.5, 1],
    ]) {
      pos.push(Math.cos(a) * s, t, Math.sin(a) * s);
      uv.push((cx + (s + 0.5) * (1 - 2 * e) + e) / 4, (cy + (1 - t) * (1 - 2 * e) + e) / 4);
    }
    const b = card * 4;
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const spots = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) spots.set([rand() * plot, rand() * plot, rand() * Math.PI, 0.6 + rand() * 0.6], i * 4);
  g.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spots, 4));
  g.instanceCount = count;
  const material = new THREE.MeshLambertMaterial({ map: o.atlas, alphaTest: 0.3, alphaToCoverage: true, side: THREE.DoubleSide });
  const eye = { value: new THREE.Vector3() };
  const mask = lawnMask(o.rect, o.blocked);
  material.addEventListener("dispose", () => mask.dispose());
  const mesh = new THREE.Mesh(g, material);
  mesh.name = "Grounds · turf";
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  o.scene.add(mesh);
  return {
    mesh,
    material,
    follow(at) {
      eye.value.copy(at);
      mesh.visible = at.z > 3.2 || Math.abs(at.x) < 1.6;
    },
    place(shader) {
      shader.uniforms.uEye = eye;
      shader.uniforms.uLawn = { value: mask };
      shader.uniforms.uLawnRect = { value: new THREE.Vector4(o.rect.x0, o.rect.z0, 1 / o.rect.size, 1 / o.rect.size) };
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec4 aSpot; uniform vec3 uEye; uniform sampler2D uLawn; uniform vec4 uLawnRect;",
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
{
  vec2 spot = uEye.xz + mod(aSpot.xy - uEye.xz, ${plot.toFixed(1)}) - ${(plot / 2).toFixed(1)};
  float away = distance(spot, uEye.xz);
  float grows = texture2D(uLawn, (spot - uLawnRect.xy) * uLawnRect.zw).r;
  float size = aSpot.w * step(0.6, grows) * (1.0 - smoothstep(${(plot * 0.263).toFixed(1)}, ${(plot / 2 - 0.1).toFixed(1)}, away));
  float c = cos(aSpot.z), s = sin(aSpot.z);
  vec3 blade = transformed * vec3(0.17, 0.085, 0.17) * size;
  float air = transformed.y * size * 0.014 * sin(uTime * 1.9 + spot.x * 1.3 + spot.y * 0.9);
  transformed = vec3(spot.x + blade.x * c - blade.z * s + air, blade.y - 0.006, spot.y + blade.x * s + blade.z * c);
}`,
        );
    },
  };
}
