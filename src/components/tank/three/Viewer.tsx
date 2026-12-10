"use client";
// The 3D viewer: plain three.js. One model, or two side by side (the matched pair) at the same scale.
//
// Two looks:
// - "print": the mesh you download, in one colour on a 220 mm print bed, with its creases drawn.
// - "product": the finished product in a soft studio. When the model's parts are given (`parts`,
//   from /api/tank/cad/parts), each part is its own piece in its own material: a moulded shell,
//   coloured controls, a glowing light ring, a glass screen, a fabric grille (src/lib/tank/finish.ts).
//
// Break-down (product look with parts): `breakdown` takes the model apart, `spread` says how far.
// Each piece can then be dragged anywhere, and named labels follow the pieces. Clicking a piece
// calls `onPick` with its part's index (null for empty space). `regroup` (a counter) puts every
// dragged piece back.
//
// Drag to turn, scroll to zoom, right-drag to pan; arrow keys and + / - work when the view has
// focus. A slow idle turn stops at the first touch and never starts for people who ask for
// reduced motion; under reduced motion the break-down also moves without animation.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { partFinish, shownFinish } from "@/lib/tank/finish";
import type { CadPiece, ShapeProgram } from "@/lib/tank/types";
import { decodeBase64, loadMesh } from "./meshes";
import { partGhost } from "./parts";
import { explodeLayout, finishMaterial, studioEnvironment, type Tone } from "./product";
import { addLights, BED_PITCH, bedGrid, contactShadow, creaseLines, disposeGroup, frame, modelMaterial, parseStl, readPalette, shadowFloor, studioSweep, type Palette } from "./stage";

export interface ViewerModel {
  /** Stable name for this slot, for example the idea id. */
  id: string;
  /** The built mesh in the cache… */
  hash?: string | null;
  /** …or the STL bytes themselves (a live slider preview). Wins over `hash`. */
  stl?: ArrayBuffer | null;
  tone?: Tone;
}

/** One part of the shown model's shape program to light up (single-model views only). */
export interface ViewerHighlight {
  program: ShapeProgram;
  values: Record<string, number>;
  index: number;
}

/** The shown model taken apart (single-model views only). `key` changes whenever the pieces do. */
export interface ViewerParts {
  key: string;
  program: ShapeProgram;
  pieces: CadPiece[];
}

export type ViewerLook = "product" | "print";

interface Rig {
  show: (models: ViewerModel[], refit: boolean) => void;
  highlight: (h: ViewerHighlight | null) => void;
  look: (look: ViewerLook) => void;
  parts: (parts: ViewerParts | null, tone: Tone) => void;
  spread: (amount: number) => void;
  regroup: () => void;
  reset: () => void;
  nudge: (azimuth: number, polar: number, zoom: number) => void;
}

interface PieceData {
  part: number;
  base: THREE.Vector3; // where the break-down puts it at spread 1 (an offset from where it sits)
  manual: THREE.Vector3; // how far it has been dragged
  manualTarget: THREE.Vector3;
  centre: THREE.Vector3; // centre of its mesh, in the model's frame
  anchor: THREE.Vector3; // a point on the piece itself, near its centre (a ring's centre is empty): where its label points
  glow: number; // the material's own emissive strength (lights glow)
  glowColor: THREE.Color;
}

const AMBER = new THREE.Color("#f59e0b");
const LIFT = 0.3; // how far the whole model rises at spread 1, as a share of its radius (keeps pieces off the floor)

export default function Viewer({
  models,
  description,
  fitKey,
  highlight = null,
  look = "print",
  parts = null,
  breakdown = false,
  spread = 0.7,
  regroup = 0,
  onPick,
  onModelClick,
  className,
  children,
}: {
  models: ViewerModel[];
  description: string;
  fitKey?: string;
  highlight?: ViewerHighlight | null;
  look?: ViewerLook;
  parts?: ViewerParts | null;
  breakdown?: boolean;
  spread?: number;
  regroup?: number;
  onPick?: (part: number | null) => void;
  /** A click (not a drag) that lands on the model itself, whole or taken apart. */
  onModelClick?: () => void;
  className?: string;
  children?: ReactNode;
}) {
  const host = useRef<HTMLDivElement>(null);
  const rig = useRef<Rig | null>(null);
  const lastFit = useRef<string | null>(null);
  const labels = useRef(new Map<number, HTMLElement>());
  const pickRef = useRef(onPick);
  const modelClickRef = useRef(onModelClick);
  const [problem, setProblem] = useState<string | null>(null);
  const tone: Tone = models[0]?.tone ?? "platform";

  useEffect(() => {
    pickRef.current = onPick;
    modelClickRef.current = onModelClick;
  });

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      // Reported after the effect, as any other answer from the browser would be.
      queueMicrotask(() => setProblem("This browser cannot show 3D here (WebGL is switched off). The model is still built: you can download it below."));
      return;
    }
    const palette: Palette = readPalette();
    const accent = readAccent();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = palette.background;
    const environment = studioEnvironment(renderer);
    const sweep = studioSweep(palette.background); // the product look's backdrop
    const key = addLights(scene);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.4;
    key.shadow.radius = 5;
    const camera = new THREE.PerspectiveCamera(32, 1, 1, 5000);
    camera.up.set(0, 0, 1);
    camera.position.set(260, -380, 240);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    controls.autoRotate = !calm.matches;
    controls.autoRotateSpeed = 1; // one turn a minute (the limit is one turn in 40 seconds)
    const stopTurning = () => {
      controls.autoRotate = false;
    };
    controls.addEventListener("start", stopTurning);
    calm.addEventListener("change", stopTurning);

    let grid = bedGrid(palette, 1);
    scene.add(grid);
    let floor = shadowFloor(1);
    scene.add(floor);
    let beds = 1;
    const meshes = new THREE.Group();
    scene.add(meshes);
    const materials = { platform: modelMaterial(palette.model), baseline: modelMaterial(palette.baseline) };
    const shells = { platform: finishMaterial("shell", "platform", accent), baseline: finishMaterial("shell", "baseline", accent) };
    const ghosts = new THREE.Group();
    scene.add(ghosts);
    const contacts = new THREE.Group(); // a soft contact shadow under each model (product look)
    scene.add(contacts);
    const lift = new THREE.Group(); // raises the pieces as they spread, so none goes through the floor
    const pieces = new THREE.Group();
    lift.add(pieces);
    scene.add(lift);

    let currentLook: ViewerLook = "print";
    let partsKey = "";
    let pieceTone: Tone = "platform";
    let lit: ViewerHighlight | null = null;
    let hovered: number | null = null;
    let spreadTarget = 0;
    let spreadNow = 0;
    let radius = 60;

    let dirty = true;
    let seen = true;
    let frameId = 0;
    let last = performance.now();
    let disposed = false;
    let job = 0;
    const box = new THREE.Box3();
    const usingPieces = () => currentLook === "product" && pieces.children.length > 0;

    // ---------- looks, tints and the break-down ----------

    const applyLook = () => {
      const product = currentLook === "product";
      scene.environment = product ? environment : null;
      scene.background = product ? sweep : palette.background;
      contacts.visible = product && spreadTarget === 0;
      scene.environmentIntensity = 0.85;
      grid.visible = !product;
      (floor.material as THREE.ShadowMaterial).opacity = product ? 0.2 : 0.16;
      meshes.visible = !usingPieces();
      for (const m of meshes.children as THREE.Mesh[]) {
        const t = (m.userData.tone as Tone) ?? "platform";
        m.material = product ? shells[t] : materials[t];
        m.children.forEach((c) => (c.visible = !product)); // crease lines belong to the print look
      }
      pieces.visible = usingPieces();
      applyTints();
      dirty = true;
    };

    const applyTints = () => {
      const focus = lit?.index ?? null;
      const onPieces = focus !== null && pieces.children.some((m) => (m.userData as PieceData).part === focus);
      for (const m of pieces.children as THREE.Mesh[]) {
        const d = m.userData as PieceData;
        const mat = m.material as THREE.MeshPhysicalMaterial;
        const mine = focus !== null && d.part === focus;
        const hover = focus === null && hovered !== null && d.part === hovered;
        const fadeIt = focus !== null && !mine;
        mat.emissive.copy(mine || hover ? AMBER : d.glowColor);
        mat.emissiveIntensity = mine ? 0.45 : hover ? 0.22 : d.glow;
        const wantClear = mat.transmission > 0;
        mat.transparent = fadeIt || wantClear;
        mat.opacity = fadeIt ? (onPieces ? 0.22 : 0.32) : 1;
        mat.depthWrite = !fadeIt;
        mat.needsUpdate = true;
      }
      // Openings that have no piece of their own (holes) are shown as a ghost, as in the print look.
      ghosts.children.slice().forEach((old) => {
        ghosts.remove(old);
        disposeGroup(old);
      });
      const ghostIt = lit && !(usingPieces() && onPieces);
      const ghost = ghostIt && lit ? partGhost(lit.program, lit.values, lit.index, { add: palette.part, cut: palette.opening }) : null;
      if (ghost) ghosts.add(ghost);
      const fadePrint = !!ghost && !usingPieces();
      for (const m of [materials.platform, materials.baseline, shells.platform, shells.baseline]) {
        m.transparent = fadePrint;
        m.opacity = fadePrint ? 0.32 : 1;
        m.depthWrite = !fadePrint;
        m.needsUpdate = true;
      }
      dirty = true;
    };

    const placePieces = () => {
      for (const m of pieces.children) {
        const d = m.userData as PieceData;
        m.position.copy(d.base).multiplyScalar(spreadNow).add(d.manual);
      }
      lift.position.z = spreadNow * radius * LIFT;
    };

    /** The box the pieces fill at a given spread (dragged pieces included). */
    const piecesBox = (amount: number) => {
      const out = new THREE.Box3();
      const b = new THREE.Box3();
      for (const m of pieces.children as THREE.Mesh[]) {
        const d = m.userData as PieceData;
        b.copy(m.geometry.boundingBox!).translate(d.base.clone().multiplyScalar(amount).add(d.manualTarget));
        out.union(b);
      }
      out.translate(new THREE.Vector3(0, 0, amount * radius * LIFT));
      return out;
    };

    // A short camera move, so the view widens as the pieces spread and closes in again after.
    let flight: { from: THREE.Vector3; to: THREE.Vector3; fromTarget: THREE.Vector3; toTarget: THREE.Vector3; t: number } | null = null;
    const flyTo = (target: THREE.Box3, margin: number) => {
      if (target.isEmpty()) return;
      const sphere = target.getBoundingSphere(new THREE.Sphere());
      const fov = THREE.MathUtils.degToRad(camera.fov);
      const fit = Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * camera.aspect));
      const distance = (Math.max(sphere.radius, 10) / Math.sin(fit / 2)) * margin;
      const direction = camera.position.clone().sub(controls.target).normalize();
      const to = sphere.center.clone().add(direction.multiplyScalar(distance));
      controls.maxDistance = Math.max(controls.maxDistance, distance * 2);
      if (calm.matches) {
        camera.position.copy(to);
        controls.target.copy(sphere.center);
        controls.update();
        dirty = true;
        return;
      }
      flight = { from: camera.position.clone(), to, fromTarget: controls.target.clone(), toTarget: sphere.center.clone(), t: 0 };
    };

    // ---------- framing and size ----------

    const fit = () => {
      box.makeEmpty();
      meshes.children.forEach((m) => box.expandByObject(m));
      if (box.isEmpty()) box.set(new THREE.Vector3(-60, -60, 0), new THREE.Vector3(60, 60, 80));
      contacts.children.slice().forEach((old) => {
        contacts.remove(old);
        disposeGroup(old);
      });
      for (const m of meshes.children) contacts.add(contactShadow(new THREE.Box3().setFromObject(m)));
      const distance = frame(camera, box, controls.target, beds > 1 ? 1.05 : 0.92);
      controls.minDistance = distance * 0.25;
      controls.maxDistance = distance * 4;
      // The key light follows the model, and its shadow box is just big enough for it (and its pieces, spread).
      const r = Math.max(40, box.getBoundingSphere(new THREE.Sphere()).radius) * (pieces.children.length ? 2.2 : 1);
      key.target.position.copy(controls.target);
      key.position.copy(controls.target).add(new THREE.Vector3(-0.6, -0.9, 2).normalize().multiplyScalar(r * 4));
      Object.assign(key.shadow.camera, { left: -r * 1.6, right: r * 1.6, top: r * 1.6, bottom: -r * 1.6, near: r, far: r * 8 });
      key.shadow.camera.updateProjectionMatrix();
      controls.update();
      dirty = true;
    };

    const resize = () => {
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      dirty = true;
    };
    const sizes = new ResizeObserver(resize);
    sizes.observe(el);
    resize();
    const watcher = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
    });
    watcher.observe(el);

    // ---------- labels that follow the pieces ----------

    const v = new THREE.Vector3();
    const placeLabels = () => {
      const show = usingPieces();
      const w = el.clientWidth;
      const h = el.clientHeight;
      const best = new Map<number, THREE.Mesh>();
      if (show)
        for (const m of pieces.children as THREE.Mesh[]) {
          const p = (m.userData as PieceData).part;
          const had = best.get(p);
          if (!had || m.geometry.boundingSphere!.radius > had.geometry.boundingSphere!.radius) best.set(p, m);
        }
      const open = spreadNow > 0.35;
      labels.current.forEach((label, part) => {
        const m = best.get(part);
        const wanted = m && (open || lit?.index === part || hovered === part);
        if (!m || !wanted) {
          label.style.opacity = "0";
          return;
        }
        v.copy((m.userData as PieceData).anchor).applyMatrix4(m.matrixWorld);
        v.project(camera);
        if (v.z > 1) {
          label.style.opacity = "0";
          return;
        }
        label.style.opacity = "1";
        label.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -130%)`;
        label.dataset.on = lit?.index === part || hovered === part ? "true" : "false";
      });
    };

    // ---------- the loop ----------

    const tick = (now: number) => {
      frameId = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!seen || document.hidden) return;
      let moving = false;
      if (Math.abs(spreadTarget - spreadNow) > 0.001) {
        spreadNow = calm.matches ? spreadTarget : spreadNow + (spreadTarget - spreadNow) * Math.min(1, dt * 7);
        if (Math.abs(spreadTarget - spreadNow) <= 0.001) spreadNow = spreadTarget;
        moving = true;
      }
      for (const m of pieces.children) {
        const d = m.userData as PieceData;
        if (d.manual.distanceToSquared(d.manualTarget) > 0.0004) {
          if (calm.matches) d.manual.copy(d.manualTarget);
          else d.manual.lerp(d.manualTarget, Math.min(1, dt * 9));
          moving = true;
        }
      }
      if (moving) placePieces();
      if (flight) {
        flight.t = Math.min(1, flight.t + dt / 0.7);
        const e = 1 - Math.pow(1 - flight.t, 3);
        camera.position.lerpVectors(flight.from, flight.to, e);
        controls.target.lerpVectors(flight.fromTarget, flight.toTarget, e);
        if (flight.t >= 1) flight = null;
        moving = true;
      }
      if (controls.update(dt) || dirty || moving) {
        dirty = false;
        renderer.render(scene, camera);
        placeLabels();
      }
    };
    frameId = requestAnimationFrame(tick);

    const lost = (e: Event) => {
      e.preventDefault();
      setProblem("The browser paused the 3D view. Reload the page to bring it back.");
    };
    renderer.domElement.addEventListener("webglcontextlost", lost);

    // ---------- pointing, picking and dragging pieces ----------

    const ray = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const aim = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(pointer, camera);
    };
    const pieceAt = (e: PointerEvent): THREE.Mesh | null => {
      if (!usingPieces()) return null;
      aim(e);
      const hit = ray.intersectObjects(pieces.children, false)[0];
      return hit ? (hit.object as THREE.Mesh) : null;
    };
    let drag: { mesh: THREE.Mesh; plane: THREE.Plane; from: THREE.Vector3; start: THREE.Vector3; x: number; y: number; moved: boolean } | null = null;
    let press: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      press = { x: e.clientX, y: e.clientY };
      const mesh = spreadTarget > 0 ? pieceAt(e) : null;
      if (!mesh) return;
      // Take the pointer before the orbit controls see it: this press moves a piece, not the camera.
      controls.enabled = false;
      controls.autoRotate = false;
      e.stopImmediatePropagation();
      renderer.domElement.setPointerCapture(e.pointerId);
      const d = mesh.userData as PieceData;
      const at = d.centre.clone().applyMatrix4(mesh.matrixWorld);
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), at);
      const from = ray.ray.intersectPlane(plane, new THREE.Vector3()) ?? at;
      drag = { mesh, plane, from, start: d.manualTarget.clone(), x: e.clientX, y: e.clientY, moved: false };
      renderer.domElement.style.cursor = "grabbing";
    };
    const move = (e: PointerEvent) => {
      if (drag) {
        aim(e);
        const hit = ray.ray.intersectPlane(drag.plane, new THREE.Vector3());
        if (!hit) return;
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 3) drag.moved = true;
        const d = drag.mesh.userData as PieceData;
        d.manualTarget.copy(drag.start).add(hit.sub(drag.from));
        d.manual.copy(d.manualTarget);
        placePieces();
        dirty = true;
        return;
      }
      if (e.buttons) return; // turning the camera
      const mesh = pieceAt(e);
      const part = mesh ? (mesh.userData as PieceData).part : null;
      renderer.domElement.style.cursor = mesh ? (spreadTarget > 0 ? "grab" : "pointer") : "";
      if (part !== hovered) {
        hovered = part;
        applyTints();
      }
    };
    const up = (e: PointerEvent) => {
      const wasDrag = drag;
      if (drag) {
        renderer.domElement.releasePointerCapture?.(e.pointerId);
        drag = null;
        controls.enabled = true;
        renderer.domElement.style.cursor = "grab";
      }
      const still = press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 4;
      press = null;
      if (wasDrag?.moved || !still) return;
      if (modelClickRef.current) {
        aim(e);
        if (ray.intersectObjects(usingPieces() ? pieces.children : meshes.children, true).length) modelClickRef.current();
      }
      if (!pickRef.current || !usingPieces()) return;
      const mesh = wasDrag?.mesh ?? pieceAt(e);
      pickRef.current(mesh ? (mesh.userData as PieceData).part : null);
    };
    const leave = () => {
      if (hovered !== null && !drag) {
        hovered = null;
        applyTints();
      }
    };
    renderer.domElement.addEventListener("pointerdown", down, { capture: true });
    renderer.domElement.addEventListener("pointermove", move);
    renderer.domElement.addEventListener("pointerup", up);
    renderer.domElement.addEventListener("pointerleave", leave);

    // ---------- the rig the React side drives ----------

    const clearPieces = () => {
      pieces.children.slice().forEach((m) => {
        pieces.remove(m);
        disposeGroup(m);
      });
    };

    rig.current = {
      show(list, refit) {
        const mine = ++job;
        const wanted = list.filter((m) => m.stl || m.hash);
        Promise.all(wanted.map(async (m) => ({ m, slot: list.indexOf(m), bytes: m.stl ?? (await loadMesh(m.hash!)) })))
          .then((loaded) => {
            if (disposed || mine !== job) return;
            meshes.children.slice().forEach((old) => {
              meshes.remove(old);
              old.traverse((o) => {
                (o as THREE.Mesh).geometry?.dispose();
                if (o instanceof THREE.LineSegments) (o.material as THREE.Material).dispose();
              });
            });
            const count = Math.max(1, list.length);
            for (const { m, slot, bytes } of loaded) {
              const geometry = parseStl(bytes);
              const t = m.tone ?? "platform";
              const mesh = new THREE.Mesh(geometry, materials[t]);
              mesh.userData.tone = t;
              mesh.castShadow = true;
              mesh.receiveShadow = true;
              mesh.add(creaseLines(geometry, t === "baseline" ? palette.edge : palette.line));
              mesh.position.x = (slot - (count - 1) / 2) * BED_PITCH;
              meshes.add(mesh);
            }
            if (count !== beds) {
              scene.remove(grid, floor);
              disposeGroup(grid);
              disposeGroup(floor);
              grid = bedGrid(palette, count);
              floor = shadowFloor(count);
              scene.add(grid, floor);
              beds = count;
              refit = true;
            }
            setProblem(null);
            applyLook();
            if (refit) fit();
            dirty = true;
          })
          .catch((e: Error) => {
            if (!disposed && mine === job) setProblem(e.message || "The 3D model could not be loaded.");
          });
      },
      highlight(h) {
        lit = h;
        applyTints();
      },
      look(next) {
        currentLook = next;
        applyLook();
      },
      parts(next, t) {
        const k = next ? `${next.key}:${t}` : "";
        if (k === partsKey) return;
        partsKey = k;
        clearPieces();
        pieceTone = t;
        if (next) {
          const variants = new Map<number, number>(); // the n-th set of small parts gets the n-th playful colour
          next.program.parts.forEach((p, i) => {
            if (/\b(bead|peg)\b/i.test(p.name) && partFinish(p) === "accent") variants.set(i, variants.size + 1);
          });
          const all = new THREE.Box3();
          const solid = next.pieces.reduce((sum, p) => sum + (p.inlay ? 0 : p.volume), 0) || 1;
          const byPart = new Map<number, number>();
          for (const p of next.pieces) byPart.set(p.part, (byPart.get(p.part) ?? 0) + p.volume);
          const made = next.pieces.map((piece) => {
            const geometry = parseStl(decodeBase64(piece.stl_b64));
            geometry.computeBoundingSphere();
            all.union(geometry.boundingBox!);
            const part = next.program.parts[piece.part];
            const finish = part ? shownFinish(part, (byPart.get(piece.part) ?? 0) / solid) : "shell";
            const material = finishMaterial(finish, pieceTone, accent, variants.get(piece.part) ?? 0);
            const mesh = new THREE.Mesh(geometry, material);
            mesh.castShadow = finish !== "light";
            mesh.receiveShadow = true;
            const centre = geometry.boundingBox!.getCenter(new THREE.Vector3());
            const data: PieceData = { part: piece.part, base: new THREE.Vector3(), manual: new THREE.Vector3(), manualTarget: new THREE.Vector3(), centre, anchor: anchorOf(geometry, centre), glow: material.emissiveIntensity, glowColor: material.emissive.clone() };
            mesh.userData = data;
            return { mesh, item: { center: centre, volume: piece.volume, inlay: piece.inlay } };
          });
          const sphere = all.getBoundingSphere(new THREE.Sphere());
          radius = sphere.radius;
          const offsets = explodeLayout(
            made.map((x) => x.item),
            radius,
          );
          made.forEach(({ mesh }, i) => {
            (mesh.userData as PieceData).base.copy(offsets[i]);
            pieces.add(mesh);
          });
        }
        placePieces();
        applyLook();
      },
      spread(amount) {
        const was = spreadTarget;
        spreadTarget = Math.max(0, Math.min(1, amount));
        if (spreadTarget > 0) controls.autoRotate = false;
        contacts.visible = currentLook === "product" && spreadTarget === 0; // the pieces lift off the floor
        dirty = true;
        if (!pieces.children.length) return;
        // Widen the view as the pieces spread; close in again when they come back together.
        if (Math.abs(was - spreadTarget) > 0.05 || (spreadTarget === 0) !== (was === 0)) flyTo(piecesBox(spreadTarget), spreadTarget > 0 ? 0.82 : 0.92);
        dirty = true;
      },
      regroup() {
        for (const m of pieces.children) (m.userData as PieceData).manualTarget.set(0, 0, 0);
        if (pieces.children.length) flyTo(piecesBox(spreadTarget), spreadTarget > 0 ? 0.82 : 0.92);
        dirty = true;
      },
      reset() {
        flight = null;
        fit();
        if (spreadTarget > 0 && pieces.children.length) flyTo(piecesBox(spreadTarget), 0.82);
      },
      nudge(azimuth, polar, zoom) {
        controls.autoRotate = false;
        flight = null;
        const offset = camera.position.clone().sub(controls.target);
        const s = new THREE.Spherical().setFromVector3(new THREE.Vector3(offset.x, offset.z, -offset.y)); // to Y-up and back
        s.theta += azimuth;
        s.phi = Math.min(Math.PI - 0.05, Math.max(0.05, s.phi + polar));
        s.radius = Math.min(controls.maxDistance, Math.max(controls.minDistance, s.radius * zoom));
        const p = new THREE.Vector3().setFromSpherical(s);
        camera.position.set(controls.target.x + p.x, controls.target.y - p.z, controls.target.z + p.y);
        camera.lookAt(controls.target);
        dirty = true;
      },
    };

    return () => {
      disposed = true;
      rig.current = null;
      lastFit.current = null;
      cancelAnimationFrame(frameId);
      sizes.disconnect();
      watcher.disconnect();
      calm.removeEventListener("change", stopTurning);
      controls.removeEventListener("start", stopTurning);
      controls.dispose();
      renderer.domElement.removeEventListener("webglcontextlost", lost);
      renderer.domElement.removeEventListener("pointerdown", down, { capture: true });
      renderer.domElement.removeEventListener("pointermove", move);
      renderer.domElement.removeEventListener("pointerup", up);
      renderer.domElement.removeEventListener("pointerleave", leave);
      disposeGroup(grid);
      disposeGroup(floor);
      disposeGroup(ghosts);
      disposeGroup(contacts);
      sweep.dispose();
      clearPieces();
      meshes.children.forEach((m) => m.traverse((o) => (o as THREE.Mesh).geometry?.dispose()));
      for (const m of [materials.platform, materials.baseline, shells.platform, shells.baseline]) m.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, []);

  // Show the current meshes. The camera is re-aimed only when the subject changes (fitKey), so
  // moving a slider never makes the view jump.
  const signature = models.map((m) => `${m.id}:${m.tone ?? ""}:${m.stl ? `b${m.stl.byteLength}` : (m.hash ?? "-")}`).join("|");
  const latest = useRef(models);
  useEffect(() => {
    latest.current = models;
  });
  useEffect(() => {
    const key = fitKey ?? "";
    const loadable = latest.current.some((m) => m.stl || m.hash);
    rig.current?.show(latest.current, loadable && lastFit.current !== key);
    if (loadable) lastFit.current = key;
  }, [signature, fitKey]);

  const lit = highlight ? `${highlight.index}:${JSON.stringify(highlight.values)}:${highlight.program.parts.length}` : "";
  const latestHighlight = useRef(highlight);
  useEffect(() => {
    latestHighlight.current = highlight;
  });
  useEffect(() => {
    rig.current?.highlight(latestHighlight.current);
  }, [lit]);

  useEffect(() => {
    rig.current?.look(look);
  }, [look]);

  const latestParts = useRef(parts);
  useEffect(() => {
    latestParts.current = parts;
  });
  const partsKey = parts?.key ?? "";
  useEffect(() => {
    rig.current?.parts(latestParts.current, tone);
  }, [partsKey, tone]);

  const amount = breakdown && parts ? spread : 0;
  useEffect(() => {
    rig.current?.spread(amount);
  }, [amount, partsKey]);

  useEffect(() => {
    if (regroup) rig.current?.regroup();
  }, [regroup]);

  // One label per part that has a piece, placed by the rig as the pieces move.
  const named = useMemo(() => {
    if (!parts) return [];
    const seen = new Set<number>();
    return parts.pieces.flatMap((p) => {
      if (seen.has(p.part)) return [];
      seen.add(p.part);
      const name = parts.program.parts[p.part]?.name ?? "";
      return [{ part: p.part, name: name.charAt(0).toUpperCase() + name.slice(1) }];
    });
  }, [parts]);

  const onKey = (e: React.KeyboardEvent) => {
    const step = Math.PI / 18;
    const moves: Record<string, [number, number, number]> = { ArrowLeft: [-step, 0, 1], ArrowRight: [step, 0, 1], ArrowUp: [0, -step, 1], ArrowDown: [0, step, 1], "+": [0, 0, 0.87], "=": [0, 0, 0.87], "-": [0, 0, 1.15] };
    if (e.key === "Home" || e.key === "0") rig.current?.reset();
    else if (moves[e.key]) rig.current?.nudge(...moves[e.key]);
    else return;
    e.preventDefault();
  };

  return (
    <div className={cn("relative overflow-hidden rounded-xl border border-line bg-abyss", className)}>
      <div ref={host} role="img" aria-label={description} tabIndex={0} onKeyDown={onKey} className="absolute inset-0 touch-none" />
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {look === "product" &&
          named.map(({ part, name }) => (
            <span
              key={`${partsKey}:${part}`}
              ref={(node) => {
                if (node) labels.current.set(part, node);
                else labels.current.delete(part);
              }}
              className="dt-part-label absolute top-0 left-0 rounded-full border border-line bg-navy/90 px-2 py-0.5 text-xs whitespace-nowrap text-foam opacity-0 shadow-sm transition-opacity duration-200"
            >
              {name}
            </span>
          ))}
      </div>
      {problem && (
        <p role="status" className="absolute inset-x-4 top-1/2 -translate-y-1/2 text-center text-sm text-mist">
          {problem}
        </p>
      )}
      {children}
      <Button size="sm" onClick={() => rig.current?.reset()} className="absolute right-2 bottom-2">
        Reset view
      </Button>
    </div>
  );
}

/** The theme's accent colour (the controls of your idea in the product look). */
function readAccent(): THREE.Color {
  const value = getComputedStyle(document.documentElement).getPropertyValue("--color-cyan").trim() || "#1557d6";
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.Color("#1557d6");
  ctx.fillStyle = value;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
}

/** The highest point of a piece among those nearest its centre: on the piece, and on top of it. */
function anchorOf(geometry: THREE.BufferGeometry, centre: THREE.Vector3): THREE.Vector3 {
  const pos = geometry.getAttribute("position");
  const p = new THREE.Vector3();
  let best = Infinity;
  const out = centre.clone();
  const step = Math.max(1, Math.floor(pos.count / 4000));
  for (let i = 0; i < pos.count; i += step) {
    p.fromBufferAttribute(pos, i);
    const score = Math.hypot(p.x - centre.x, p.y - centre.y) - (p.z - centre.z) * 0.6; // near the middle, and high up
    if (score < best) {
      best = score;
      out.copy(p);
    }
  }
  return out;
}
