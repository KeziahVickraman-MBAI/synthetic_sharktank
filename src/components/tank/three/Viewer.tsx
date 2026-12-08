"use client";
// The 3D viewer: plain three.js. One model on a 220 mm print bed, or two side by side (the
// matched pair), each on its own bed and at the same scale. Colours come from the theme tokens,
// lighting is plain and neutral. Drag to turn, scroll to zoom, right-drag to pan; arrow keys and
// + / - work when the view has focus. A slow idle turn (one turn a minute) stops at the first
// touch and never starts for people who ask for reduced motion.
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { loadMesh } from "./meshes";
import { addLights, BED_PITCH, bedGrid, disposeGroup, frame, modelMaterial, parseStl, readPalette, type Palette } from "./stage";

export interface ViewerModel {
  /** Stable name for this slot, for example the idea id. */
  id: string;
  /** The built mesh in the cache… */
  hash?: string | null;
  /** …or the STL bytes themselves (a live slider preview). Wins over `hash`. */
  stl?: ArrayBuffer | null;
  tone?: "platform" | "baseline";
}

interface Rig {
  show: (models: ViewerModel[], refit: boolean) => void;
  reset: () => void;
  nudge: (azimuth: number, polar: number, zoom: number) => void;
}

export default function Viewer({ models, description, fitKey, className }: { models: ViewerModel[]; description: string; fitKey?: string; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const rig = useRef<Rig | null>(null);
  const lastFit = useRef<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = palette.background;
    addLights(scene);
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
    let beds = 1;
    const meshes = new THREE.Group();
    scene.add(meshes);
    const materials = { platform: modelMaterial(palette.model), baseline: modelMaterial(palette.baseline) };

    let dirty = true;
    let seen = true;
    let frameId = 0;
    let last = performance.now();
    let disposed = false;
    let job = 0;
    const box = new THREE.Box3();

    const fit = () => {
      box.makeEmpty();
      meshes.children.forEach((m) => box.expandByObject(m));
      if (box.isEmpty()) box.set(new THREE.Vector3(-60, -60, 0), new THREE.Vector3(60, 60, 80));
      const distance = frame(camera, box, controls.target);
      controls.minDistance = distance * 0.25;
      controls.maxDistance = distance * 4;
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

    const tick = (now: number) => {
      frameId = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!seen || document.hidden) return;
      if (controls.update(dt) || dirty) {
        dirty = false;
        renderer.render(scene, camera);
      }
    };
    frameId = requestAnimationFrame(tick);

    const lost = (e: Event) => {
      e.preventDefault();
      setProblem("The browser paused the 3D view. Reload the page to bring it back.");
    };
    renderer.domElement.addEventListener("webglcontextlost", lost);

    rig.current = {
      show(list, refit) {
        const mine = ++job;
        const wanted = list.filter((m) => m.stl || m.hash);
        Promise.all(wanted.map(async (m) => ({ m, slot: list.indexOf(m), bytes: m.stl ?? (await loadMesh(m.hash!)) })))
          .then((loaded) => {
            if (disposed || mine !== job) return;
            meshes.children.slice().forEach((old) => {
              meshes.remove(old);
              (old as THREE.Mesh).geometry.dispose();
            });
            const count = Math.max(1, list.length);
            for (const { m, slot, bytes } of loaded) {
              const mesh = new THREE.Mesh(parseStl(bytes), materials[m.tone ?? "platform"]);
              mesh.position.x = (slot - (count - 1) / 2) * BED_PITCH;
              meshes.add(mesh);
            }
            if (count !== beds) {
              scene.remove(grid);
              disposeGroup(grid);
              grid = bedGrid(palette, count);
              scene.add(grid);
              beds = count;
              refit = true;
            }
            setProblem(null);
            if (refit) fit();
            dirty = true;
          })
          .catch((e: Error) => {
            if (!disposed && mine === job) setProblem(e.message || "The 3D model could not be loaded.");
          });
      },
      reset: fit,
      nudge(azimuth, polar, zoom) {
        controls.autoRotate = false;
        const offset = camera.position.clone().sub(controls.target);
        const s = new THREE.Spherical().setFromVector3(new THREE.Vector3(offset.x, offset.z, -offset.y)); // to Y-up and back
        s.theta += azimuth;
        s.phi = Math.min(Math.PI - 0.05, Math.max(0.05, s.phi + polar));
        s.radius = Math.min(controls.maxDistance, Math.max(controls.minDistance, s.radius * zoom));
        const v = new THREE.Vector3().setFromSpherical(s);
        camera.position.set(controls.target.x + v.x, controls.target.y - v.z, controls.target.z + v.y);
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
      disposeGroup(grid);
      meshes.children.forEach((m) => (m as THREE.Mesh).geometry.dispose());
      materials.platform.dispose();
      materials.baseline.dispose();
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
      {problem && (
        <p role="status" className="absolute inset-x-4 top-1/2 -translate-y-1/2 text-center text-sm text-mist">
          {problem}
        </p>
      )}
      <Button size="sm" onClick={() => rig.current?.reset()} className="absolute right-2 bottom-2">
        Reset view
      </Button>
    </div>
  );
}
