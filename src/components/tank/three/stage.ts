// The shared three.js stage: colours read from the theme's CSS variables, plain neutral lighting,
// a print-bed grid, and one offscreen renderer for every thumbnail on a page.
// Z is up, as in the STL files the CAD engine writes; a model stands on the bed at z = 0.
import * as THREE from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

export const BED_MM = 220;
export const BED_PITCH = 250; // centre to centre when two beds stand side by side

export interface Palette {
  background: THREE.Color;
  grid: THREE.Color;
  edge: THREE.Color;
  model: THREE.Color;
  baseline: THREE.Color;
  /** Crease lines drawn over a model, so slots, rings and buttons read at a glance. */
  line: THREE.Color;
  /** The highlighted part: an added piece, and a cut (an opening). */
  part: THREE.Color;
  opening: THREE.Color;
}

/** Any CSS colour (hex, rgb, oklch…) as a three.js colour, by letting a canvas paint it. */
function cssColor(names: string[]): THREE.Color {
  const style = getComputedStyle(document.documentElement);
  const value = names.map((n) => style.getPropertyValue(n).trim()).find(Boolean);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (!ctx || !value) return new THREE.Color(0.5, 0.5, 0.5);
  ctx.fillStyle = value;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
}

/** The scene's colours, from the theme tokens in globals.css. Read at mount so the viewer follows the theme. */
export function readPalette(): Palette {
  const background = cssColor(["--color-abyss"]);
  const accent = cssColor(["--color-cyan"]);
  const mist = cssColor(["--color-mist"]);
  // Your idea in a soft version of the accent, the obvious answer in plain grey: both read as
  // solids on a light page, and the two are never confused.
  const model = accent.clone().lerp(new THREE.Color(1, 1, 1), 0.38);
  return {
    background,
    grid: cssColor(["--color-ocean-hi", "--color-ocean"]),
    edge: mist,
    model,
    baseline: mist.clone().lerp(background, 0.25),
    line: model.clone().lerp(new THREE.Color(0, 0, 0), 0.55),
    part: new THREE.Color("#f59e0b"),
    opening: cssColor(["--color-coral"]),
  };
}

const loader = new STLLoader();

/** Binary STL bytes to a geometry: curved faces shade smoothly, real edges stay crisp. */
export function parseStl(bytes: ArrayBuffer): THREE.BufferGeometry {
  const raw = loader.parse(bytes);
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(25));
  if (geometry !== raw) raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}

export const modelMaterial = (color: THREE.Color) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.02 });

/** Studio light: a soft sky, a key light from above (it casts the soft shadow), a fill and a rim from behind. */
export function addLights(scene: THREE.Scene): THREE.DirectionalLight {
  scene.add(new THREE.HemisphereLight(new THREE.Color(1, 1, 1), new THREE.Color(0.5, 0.5, 0.52), 1.15));
  const key = new THREE.DirectionalLight(new THREE.Color(1, 0.98, 0.95), 2.4);
  key.position.set(-180, -260, 420);
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(new THREE.Color(0.92, 0.95, 1), 0.8);
  fill.position.set(260, -120, 160);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(new THREE.Color(1, 1, 1), 0.9);
  rim.position.set(120, 320, 220);
  scene.add(rim);
  return key;
}

/** Crease lines over a model: the edges where faces meet at more than 30 degrees. */
export function creaseLines(geometry: THREE.BufferGeometry, color: THREE.Color): THREE.LineSegments {
  return new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 30), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.35 }));
}

/** A floor that shows only the soft shadow under the model. */
export function shadowFloor(beds: number): THREE.Mesh {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(BED_PITCH * beds + 400, BED_MM + 400), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.position.z = -0.05;
  floor.receiveShadow = true;
  return floor;
}

/**
 * The product look's backdrop: a soft photo-studio sweep, lighter behind the product and falling off
 * to the page colour at the edges, so the model reads as a product shot rather than a part on a page.
 */
export function studioSweep(background: THREE.Color): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const hex = (c: THREE.Color) => `#${c.getHexString(THREE.SRGBColorSpace)}`;
  if (ctx) {
    const centre = background.clone().lerp(new THREE.Color(1, 1, 1), 0.7);
    const edge = background.clone().lerp(new THREE.Color(0, 0, 0), 0.06);
    const g = ctx.createRadialGradient(128, 110, 10, 128, 128, 190);
    g.addColorStop(0, hex(centre));
    g.addColorStop(0.55, hex(background));
    g.addColorStop(1, hex(edge));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const contactTexture = (() => {
  let t: THREE.Texture | null = null;
  return () => {
    if (t) return t;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(0,0,0,0.42)");
      g.addColorStop(0.45, "rgba(0,0,0,0.22)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    t = new THREE.CanvasTexture(canvas);
    return t;
  };
})();

/**
 * A soft dark pool on the floor right under a model (a contact shadow), so it sits on the surface the
 * way a product does in a photograph instead of floating. Sized to the model's footprint.
 */
export function contactShadow(footprint: THREE.Box3): THREE.Mesh {
  const size = footprint.getSize(new THREE.Vector3());
  const centre = footprint.getCenter(new THREE.Vector3());
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false }));
  mesh.scale.set(Math.max(size.x, 10) * 1.3, Math.max(size.y, 10) * 1.3, 1);
  mesh.position.set(centre.x, centre.y, 0.02);
  mesh.renderOrder = -1;
  return mesh;
}

/** `beds` print beds of 220 mm side by side along X, as a faint 10 mm grid with a stronger outline. */
export function bedGrid(palette: Palette, beds: number): THREE.Group {
  const group = new THREE.Group();
  const half = BED_MM / 2;
  for (let b = 0; b < beds; b++) {
    const cx = (b - (beds - 1) / 2) * BED_PITCH;
    const lines: number[] = [];
    for (let k = -half + 10; k < half; k += 10) lines.push(cx + k, -half, 0, cx + k, half, 0, cx - half, k, 0, cx + half, k, 0);
    const grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(lines, 3)), new THREE.LineBasicMaterial({ color: palette.grid }));
    const corners = [cx - half, -half, 0, cx + half, -half, 0, cx + half, -half, 0, cx + half, half, 0, cx + half, half, 0, cx - half, half, 0, cx - half, half, 0, cx - half, -half, 0];
    const edge = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(corners, 3)), new THREE.LineBasicMaterial({ color: palette.edge, transparent: true, opacity: 0.6 }));
    group.add(grid, edge);
  }
  return group;
}

export function disposeGroup(group: THREE.Object3D): void {
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    const m = mesh.material;
    if (Array.isArray(m)) m.forEach((x) => x.dispose());
    else m?.dispose();
  });
}

/** Put the camera on a three-quarter view that shows the whole box. Returns the distance used. */
export function frame(camera: THREE.PerspectiveCamera, box: THREE.Box3, target: THREE.Vector3, margin = 1.25): number {
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  target.copy(sphere.center);
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const fit = Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * camera.aspect)); // the narrower of the two angles
  const distance = (Math.max(sphere.radius, 10) / Math.sin(fit / 2)) * margin;
  const azimuth = THREE.MathUtils.degToRad(-55);
  const elevation = THREE.MathUtils.degToRad(24);
  camera.position.set(target.x + distance * Math.cos(elevation) * Math.cos(azimuth), target.y + distance * Math.cos(elevation) * Math.sin(azimuth), target.z + distance * Math.sin(elevation));
  camera.near = Math.max(1, distance / 100);
  camera.far = distance * 20;
  camera.up.set(0, 0, 1);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  return distance;
}

// ---------- thumbnails: one renderer for the whole page ----------

let thumb: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; material: THREE.MeshStandardMaterial } | null | false = null;

/** A mesh as a small transparent PNG (a data URL) from a three-quarter view, or null when WebGL is unavailable. */
export function renderThumb(bytes: ArrayBuffer, size: number): string | null {
  if (thumb === false) return null;
  if (!thumb) {
    try {
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setClearColor(new THREE.Color(0, 0, 0), 0);
      const scene = new THREE.Scene();
      addLights(scene);
      const camera = new THREE.PerspectiveCamera(30, 1, 1, 5000);
      thumb = { renderer, scene, camera, material: modelMaterial(readPalette().model) };
    } catch {
      thumb = false;
      return null;
    }
  }
  const { renderer, scene, camera, material } = thumb;
  const geometry = parseStl(bytes);
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);
  try {
    const px = Math.round(Math.max(32, Math.min(512, size)) * 2); // twice the size, for sharp screens
    renderer.setPixelRatio(1);
    renderer.setSize(px, px, false);
    frame(camera, geometry.boundingBox!, new THREE.Vector3(), 1.08);
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL("image/png");
  } finally {
    scene.remove(mesh);
    geometry.dispose();
  }
}
