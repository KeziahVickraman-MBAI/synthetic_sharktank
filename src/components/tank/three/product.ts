// The product look of the 3D viewer: what each part is made of (see src/lib/tank/finish.ts) as
// three.js materials, a soft studio environment for reflections, and the layout of the
// break-down (where each piece goes when the model is taken apart).
// Your idea is a warm white shell with controls in the accent colour; the obvious answer is a
// graphite shell with grey controls, so the two are never confused.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { Finish } from "@/lib/tank/finish";

export type Tone = "platform" | "baseline";

// Extra colours for sets of small parts (beads, pegs), so each one reads as its own piece.
const PLAYFUL = ["#ef5b45", "#f2a93b", "#22a58b", "#8b5cf6"];

/** One material per piece (cheap at this size), so a piece can be tinted or faded on its own. */
export function finishMaterial(finish: Finish, tone: Tone, accent: THREE.Color, variant = 0): THREE.MeshPhysicalMaterial {
  const idea = tone === "platform";
  const c = (hex: string) => new THREE.Color(hex);
  switch (finish) {
    case "accent": {
      // The accent, a little softer than on screen, reads as coloured plastic rather than a glowing sign.
      const soft = accent.clone().offsetHSL(0, -0.18, 0.04);
      const color = variant > 0 && idea ? c(PLAYFUL[(variant - 1) % PLAYFUL.length]) : idea ? soft : c("#a3a9b1");
      return new THREE.MeshPhysicalMaterial({ color, roughness: 0.4, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.3 });
    }
    case "trim":
      // A second moulded colour for big parts: warm stone on your idea, a lighter grey on the obvious answer.
      return new THREE.MeshPhysicalMaterial({ color: c(idea ? "#d6d0c4" : "#8c929b"), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5 });
    case "silicone": {
      const soft = idea ? accent.clone().lerp(c("#ffffff"), 0.62) : c("#c4c8ce");
      return new THREE.MeshPhysicalMaterial({ color: soft, roughness: 0.82, sheen: 0.6, sheenColor: c("#ffffff"), sheenRoughness: 0.6 });
    }
    case "paper":
      return new THREE.MeshPhysicalMaterial({ color: c("#fbfaf6"), roughness: 0.95 });
    case "light": {
      const glow = idea ? c("#8fd3ff") : c("#dbe7ff");
      return new THREE.MeshPhysicalMaterial({ color: glow, emissive: glow, emissiveIntensity: idea ? 1.25 : 0.7, roughness: 0.25, clearcoat: 1 });
    }
    case "screen":
      return new THREE.MeshPhysicalMaterial({ color: c("#0e1116"), roughness: 0.06, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03 });
    case "fabric":
      return new THREE.MeshPhysicalMaterial({ color: c(idea ? "#3d4149" : "#30333a"), roughness: 1, sheen: 1, sheenColor: c("#8a8f99"), sheenRoughness: 0.8 });
    case "metal":
      return new THREE.MeshPhysicalMaterial({ color: c("#c9cdd3"), metalness: 1, roughness: 0.28 });
    case "brass":
      return new THREE.MeshPhysicalMaterial({ color: c("#cfa553"), metalness: 1, roughness: 0.3 });
    case "clear":
      return new THREE.MeshPhysicalMaterial({ color: c("#eef6ff"), roughness: 0.08, transmission: 0.92, thickness: 3, ior: 1.46, transparent: true, opacity: 1 });
    case "eink":
      return new THREE.MeshPhysicalMaterial({ color: c("#dcdfd4"), roughness: 0.8, clearcoat: 0.05 });
    case "graphite":
      return new THREE.MeshPhysicalMaterial({ color: c("#2b2d32"), roughness: 0.62, sheen: 0.35, sheenColor: c("#6b7078"), sheenRoughness: 0.7 });
    case "aluminium":
      return new THREE.MeshPhysicalMaterial({ color: c("#d3d6db"), metalness: 1, roughness: 0.26, clearcoat: 0.15, clearcoatRoughness: 0.4 });
    case "wood":
      return new THREE.MeshPhysicalMaterial({ color: c("#b88a58"), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.35 });
    case "coral":
      return new THREE.MeshPhysicalMaterial({ color: c("#ef6a4e"), roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.28 });
    case "mint":
      return new THREE.MeshPhysicalMaterial({ color: c("#72cbb0"), roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.3 });
    case "sun":
      return new THREE.MeshPhysicalMaterial({ color: c("#f3b63c"), roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.28 });
    case "sky":
      return new THREE.MeshPhysicalMaterial({ color: c("#66a8ea"), roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.28 });
    case "sage":
      return new THREE.MeshPhysicalMaterial({ color: c("#a4bea6"), roughness: 0.76, sheen: 0.5, sheenColor: c("#ffffff"), sheenRoughness: 0.6 });
    case "clay":
      return new THREE.MeshPhysicalMaterial({ color: c("#cc8b6c"), roughness: 0.74, sheen: 0.5, sheenColor: c("#ffe2d0"), sheenRoughness: 0.6 });
    case "navy":
      return new THREE.MeshPhysicalMaterial({ color: c("#2d3b5e"), roughness: 0.56, sheen: 0.4, sheenColor: c("#8da0cc"), sheenRoughness: 0.6 });
    case "rubber":
      return new THREE.MeshPhysicalMaterial({ color: c("#2b2e34"), roughness: 0.92 });
    default:
      return idea
        ? new THREE.MeshPhysicalMaterial({ color: c("#f3f1ec"), roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.45, sheen: 0.2, sheenColor: c("#ffffff") })
        : new THREE.MeshPhysicalMaterial({ color: c("#626873"), roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.5 });
  }
}

/** A soft photo-studio room, blurred, for reflections on the shell, the screen and the metal. */
export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const texture = pmrem.fromScene(room, 0.04).texture;
  room.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    (m.material as THREE.Material | undefined)?.dispose?.();
  });
  pmrem.dispose();
  return texture;
}

export interface LayoutItem {
  center: THREE.Vector3;
  volume: number;
  inlay: boolean;
}

/**
 * Where each piece goes when the model is fully taken apart (spread = 1), as an offset from where
 * it sits. The biggest solid piece (the body) stays put; every other piece moves out along the line
 * from the body's centre through its own centre, tilted upwards, the way an exploded drawing
 * lifts parts off: what sits on top goes up, what sits at the side goes out. Pieces heading the
 * same way are stacked further out one after another, so a press plate and the light ring under
 * it do not land on top of each other.
 */
export function explodeLayout(items: LayoutItem[], radius: number): THREE.Vector3[] {
  const r = Math.max(radius, 10);
  let body = -1;
  items.forEach((it, i) => {
    if (!it.inlay && (body < 0 || it.volume > items[body].volume)) body = i;
  });
  const centre = body >= 0 ? items[body].center : new THREE.Vector3();
  const dirs = items.map((it) => {
    const v = it.center.clone().sub(centre);
    if (v.length() < r * 0.08) v.set(0, 0, 1);
    v.normalize();
    v.z += 0.45;
    return v.normalize();
  });
  const order = items.map((_, i) => i).sort((a, b) => items[a].center.distanceTo(centre) - items[b].center.distanceTo(centre));
  const placed: number[] = [];
  const out = items.map(() => new THREE.Vector3());
  for (const i of order) {
    if (i === body) continue;
    const level = placed.filter((j) => dirs[j].angleTo(dirs[i]) < THREE.MathUtils.degToRad(28)).length;
    out[i] = dirs[i].clone().multiplyScalar(r * (0.6 + 0.42 * level));
    placed.push(i);
  }
  return out;
}
