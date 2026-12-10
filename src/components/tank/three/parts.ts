// One part of a shape program as a three.js solid, placed where the CAD engine puts it, so the
// Prototype screen can highlight it on the built model. Same rules as backend/app/cad.py:
// each shape sits on its base at the origin, is turned about X, then Y, then Z, moved by `at`,
// repeated around the Z axis, and finally the whole model is centred on X and Y with its lowest
// point at z = 0. That last move is worked out here from the added parts.
import * as THREE from "three";
import { evalExpr } from "@/lib/tank/shape";
import type { ShapePart, ShapeProgram } from "@/lib/tank/types";

const num = (src: string, env: Record<string, number>) => {
  try {
    const v = evalExpr(src, env);
    return Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
};

function baseGeometry(part: ShapePart, env: Record<string, number>): THREE.BufferGeometry | null {
  const s = part.size.map((x) => num(x, env));
  let g: THREE.BufferGeometry;
  if (part.shape === "box") {
    if (s[0] <= 0 || s[1] <= 0 || s[2] <= 0) return null;
    g = new THREE.BoxGeometry(s[0], s[1], s[2]).translate(0, 0, s[2] / 2);
  } else if (part.shape === "cylinder") {
    if (s[2] <= 0) return null;
    g = new THREE.CylinderGeometry(Math.max(0, s[1] / 2), Math.max(0.01, s[0] / 2), s[2], part.sides >= 3 ? part.sides : 48).rotateX(Math.PI / 2).translate(0, 0, s[2] / 2);
  } else if (part.shape === "sphere") {
    if (s[0] <= 0) return null;
    g = new THREE.SphereGeometry(s[0] / 2, 40, 24).translate(0, 0, s[0] / 2);
  } else {
    if (s[0] <= 0 || s[1] <= 0) return null;
    g = new THREE.TorusGeometry(s[0] / 2, s[1] / 2, 16, 64).translate(0, 0, s[1] / 2);
  }
  const [rx, ry, rz] = part.rot.map((x) => THREE.MathUtils.degToRad(num(x, env)));
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  const [ax, ay, az] = part.at.map((x) => num(x, env));
  g.translate(ax, ay, az);
  return g;
}

/** Every copy of one part (its repeats around Z), in the engine's frame before centring. */
function placed(part: ShapePart, env: Record<string, number>): THREE.BufferGeometry[] {
  const g = baseGeometry(part, env);
  if (!g) return [];
  const n = Math.max(1, part.repeat || 1);
  const out = [g];
  for (let k = 1; k < n; k++) out.push(g.clone().rotateZ((2 * Math.PI * k) / n));
  return out;
}

/** The move that centres the model, from the added parts (cuts rarely change the outline). */
function centring(program: ShapeProgram, env: Record<string, number>): THREE.Vector3 {
  const box = new THREE.Box3();
  for (const part of program.parts) {
    if (part.op !== "add") continue;
    for (const g of placed(part, env)) {
      g.computeBoundingBox();
      box.union(g.boundingBox!);
      g.dispose();
    }
  }
  if (box.isEmpty()) return new THREE.Vector3();
  return new THREE.Vector3(-(box.min.x + box.max.x) / 2, -(box.min.y + box.max.y) / 2, -box.min.z);
}

/** The highlighted part as a group of meshes, in the same frame as the built mesh. */
export function partGhost(program: ShapeProgram, values: Record<string, number>, index: number, colors: { add: THREE.Color; cut: THREE.Color }): THREE.Group | null {
  const part = program.parts[index];
  if (!part) return null;
  const move = centring(program, values);
  const group = new THREE.Group();
  const cutting = part.op === "cut";
  const material = new THREE.MeshStandardMaterial({ color: cutting ? colors.cut : colors.add, emissive: cutting ? colors.cut : colors.add, emissiveIntensity: 0.35, transparent: true, opacity: cutting ? 0.7 : 0.55, depthTest: false, depthWrite: false });
  for (const g of placed(part, values)) {
    g.translate(move.x, move.y, move.z);
    const mesh = new THREE.Mesh(g, material);
    mesh.renderOrder = 10;
    group.add(mesh);
  }
  return group;
}
