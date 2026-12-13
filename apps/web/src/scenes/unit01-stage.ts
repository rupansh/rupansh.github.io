import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Engine } from "@babylonjs/core/Engines/engine";
import { WebGPUEngine } from "@babylonjs/core/Engines/webgpuEngine";
import { GlowLayer } from "@babylonjs/core/Layers/glowLayer";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import { Material } from "@babylonjs/core/Materials/material";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import "@babylonjs/loaders/glTF/2.0/glTFLoader";
// unit01.glb stores normals/tangents as normalized bytes; the bare loader import registers no extensions.
import "@babylonjs/loaders/glTF/2.0/Extensions/KHR_mesh_quantization";

export type Unit01State = "BERSERK" | "TRACKING" | "STANDBY";
export type Unit01ModelSource = "glb" | "proxy";

export interface Unit01Telemetry {
  state: Unit01State;
  syncRatio: number;
  yawDeg: number;
  pitchDeg: number;
}

export interface Unit01StageOptions {
  /** Path to the processed Unit-01 .glb model in public/. Defaults to /models/unit01.glb. */
  modelUrl?: string;
  onTelemetry?: (telemetry: Unit01Telemetry) => void;
}

export interface Unit01StageHandle {
  backend: "webgpu" | "webgl";
  modelSource: Unit01ModelSource;
  triggerRoar: () => void;
  resetCamera: () => void;
  dispose: () => void;
}

interface WireframeRig {
  trackPivot: TransformNode;
  jawPivot: TransformNode | null;
  /** Armour materials of the loaded bust; the wireframe hull is cloned from the first for its emissive map. */
  armorMats: PBRMaterial[];
  /** Triangle meshes of the bust (hull) and its pre-extracted crease-line meshes. */
  armorMeshes: AbstractMesh[];
  lineMeshes: AbstractMesh[];
  animGroup: AnimationGroup | null;
  modelSource: Unit01ModelSource;
}

const EMISSIVE_IDLE = new Color3(1, 1, 1);
const EMISSIVE_BERSERK = new Color3(4.5, 0.15, 0.1);
const GLOW_IDLE = 0.55;
const GLOW_BERSERK = 1.25;
// Roar thrust: the bust moves this fraction of the way from the pivot to the camera (0.15 = about 1.18x larger
// on screen). The pivot is the point that stays put on screen; behind the head at the far shoulder, so the head
// pushes out toward its snout as the original's neck did.
const ROAR_SURGE = 0.15;
const ROAR_PIVOT = new Vector3(2, 0.3, 1.8);

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function makeLineMat(scene: Scene, name: string, colorHex: string, alpha = 1): StandardMaterial {
  const mat = new StandardMaterial(name, scene);
  mat.fillMode = Material.LineListDrawMode;
  mat.disableLighting = true;
  mat.emissiveColor = Color3.FromHexString(colorHex);
  mat.alpha = alpha;
  return mat;
}

function makeWireMat(scene: Scene, name: string, colorHex: string, alpha = 0.92): StandardMaterial {
  const mat = new StandardMaterial(name, scene);
  mat.wireframe = true;
  mat.disableLighting = true;
  mat.emissiveColor = Color3.FromHexString(colorHex);
  mat.alpha = alpha;
  return mat;
}

function makeHollowOccluderMat(scene: Scene, name: string): StandardMaterial {
  const mat = new StandardMaterial(name, scene);
  // Pure void-black unlit depth occluder matching the CRT background:
  // makes the mech read as a true HOLLOW 80s/90s hidden-line vector wireframe
  // while still blocking rear/interior wires from bleeding through.
  mat.disableLighting = true;
  mat.emissiveColor = Color3.FromHexString("#030206");
  mat.zOffset = 2.5;
  mat.zOffsetUnits = 2.0;
  return mat;
}

/**
 * Dual-pass hidden-line CRT wireframe hologram stylization.
 * Handles both static and skinned meshes cleanly by sharing the skeleton on the
 * cloned wireframe overlay without double-parenting transforms.
 */
function stylizeMeshWireframe(
  mesh: AbstractMesh,
  hullMat: StandardMaterial,
  wireMat: StandardMaterial,
): void {
  if (!(mesh instanceof Mesh) || mesh.getTotalVertices() === 0) {
    return;
  }

  mesh.material = hullMat;

  const wireOverlay = mesh.clone(`${mesh.name}-wire`, mesh.parent, true);
  if (!wireOverlay) return;

  wireOverlay.material = wireMat;
  wireOverlay.isPickable = false;

  if (mesh.skeleton) {
    // Skinned meshes MUST share the parent & skeleton directly so bones deform both passes identically.
    wireOverlay.skeleton = mesh.skeleton;
    wireOverlay.position.copyFrom(mesh.position);
    wireOverlay.scaling.copyFrom(mesh.scaling);
    if (mesh.rotationQuaternion) {
      wireOverlay.rotationQuaternion = mesh.rotationQuaternion.clone();
    } else {
      wireOverlay.rotation.copyFrom(mesh.rotation);
    }
  } else {
    wireOverlay.position.set(0, 0, 0);
    wireOverlay.rotation.set(0, 0, 0);
    wireOverlay.rotationQuaternion = null;
    wireOverlay.scaling.set(1.003, 1.003, 1.003);
    wireOverlay.parent = mesh;
  }
}

// Section lines per family: horizontal rings up the bust, and planes through its vertical axis (two meridians each).
const SECTION_RINGS = 72;
const SECTION_PLANES = 24;

/**
 * Detail lines for the wireframe: where evenly spaced planes cut the hull, like the sections of a lofted CAD
 * surface. Cut here from the hull's own triangles rather than shipped in the .glb, and skinned with its vertices'
 * weights, so every line lies exactly on the hull and deforms with it.
 */
function buildSectionLines(hull: Mesh, material: Material, density: number): Mesh | null {
  const pos = hull.getVerticesData(VertexBuffer.PositionKind);
  const tris = hull.getIndices();
  const boneOf = hull.getVerticesData(VertexBuffer.MatricesIndicesKind);
  const weightOf = hull.getVerticesData(VertexBuffer.MatricesWeightsKind);
  if (!pos || !tris || !boneOf || !weightOf || !hull.skeleton) return null;

  const count = pos.length / 3;
  const { minimum, maximum } = hull.getBoundingInfo().boundingBox;
  const outPos: number[] = [];
  const outBone: number[] = [];
  const outWeight: number[] = [];
  const outIndex: number[] = [];
  const field = new Float32Array(count);
  const blend = new Float32Array(hull.skeleton.bones.length);

  // Emits the segments where the value crosses each whole number.
  const cut = (value: (x: number, y: number, z: number) => number) => {
    for (let v = 0; v < count; v++) field[v] = value(pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!);
    const made = new Map<number, number>();
    const crossing = (a: number, b: number, level: number): number => {
      const key = (Math.min(a, b) * count + Math.max(a, b)) * 256 + (level & 255);
      let at = made.get(key);
      if (at === undefined) {
        const t = (level - field[a]!) / (field[b]! - field[a]!);
        for (let k = 0; k < 3; k++) outPos.push(pos[a * 3 + k]! * (1 - t) + pos[b * 3 + k]! * t);
        blend.fill(0);
        for (let k = 0; k < 4; k++) {
          blend[boneOf[a * 4 + k]!]! += weightOf[a * 4 + k]! * (1 - t);
          blend[boneOf[b * 4 + k]!]! += weightOf[b * 4 + k]! * t;
        }
        for (let k = 0; k < 4; k++) {
          let top = 0;
          for (let bone = 1; bone < blend.length; bone++)
            if (blend[bone]! > blend[top]!) top = bone;
          outBone.push(top);
          outWeight.push(blend[top]!);
          blend[top] = 0;
        }
        at = outPos.length / 3 - 1;
        made.set(key, at);
      }
      return at;
    };
    for (let i = 0; i < tris.length; i += 3) {
      const a = tris[i]!;
      const b = tris[i + 1]!;
      const c = tris[i + 2]!;
      const fa = field[a]!;
      const fb = field[b]!;
      const fc = field[c]!;
      const top = Math.max(fa, fb, fc);
      for (let level = Math.floor(Math.min(fa, fb, fc)) + 1; level <= top; level++) {
        const underA = fa < level;
        const underB = fb < level;
        if (underA === underB && underB === fc < level) continue;
        // The corner alone on its side of the plane comes first; the plane crosses its two edges.
        const [apex, p, q] =
          underA === underB
            ? ([c, a, b] as const)
            : underA === fc < level
              ? ([b, a, c] as const)
              : ([a, b, c] as const);
        outIndex.push(crossing(apex, p, level), crossing(apex, q, level));
      }
    }
  };

  const ringStep = (maximum.y - minimum.y) / Math.round(SECTION_RINGS * density);
  cut((_x, y) => (y - minimum.y) / ringStep);
  const cx = (minimum.x + maximum.x) / 2;
  const cz = (minimum.z + maximum.z) / 2;
  const planes = Math.round(SECTION_PLANES * density);
  for (let plane = 0; plane < planes; plane++) {
    const angle = (plane / planes) * Math.PI;
    const nx = Math.cos(angle);
    const nz = Math.sin(angle);
    // Scaled so the only whole number in range is 0: the plane itself.
    cut((x, _y, z) => ((x - cx) * nx + (z - cz) * nz) * 0.25);
  }

  const lines = new Mesh("unit01-sections", hull.getScene());
  lines.setVerticesData(VertexBuffer.PositionKind, outPos);
  lines.setVerticesData(VertexBuffer.MatricesIndicesKind, outBone);
  lines.setVerticesData(VertexBuffer.MatricesWeightsKind, outWeight);
  lines.setIndices(outIndex, outPos.length / 3);
  lines.parent = hull.parent;
  lines.position.copyFrom(hull.position);
  lines.scaling.copyFrom(hull.scaling);
  lines.rotationQuaternion = hull.rotationQuaternion?.clone() ?? null;
  if (!lines.rotationQuaternion) lines.rotation.copyFrom(hull.rotation);
  lines.skeleton = hull.skeleton;
  lines.numBoneInfluencers = hull.numBoneInfluencers;
  lines.material = material;
  lines.isPickable = false;
  lines.alwaysSelectAsActiveMesh = true;
  return lines;
}

async function tryLoadExternalGlb(
  scene: Scene,
  parentRoot: TransformNode,
  modelUrl: string,
  lineMats: {
    body: StandardMaterial;
    head: StandardMaterial;
    glow: StandardMaterial;
    fine: StandardMaterial;
  },
): Promise<WireframeRig | null> {
  try {
    const probe = await fetch(modelUrl, { method: "HEAD" });
    const contentType = probe.headers.get("content-type") ?? "";
    if (!probe.ok || contentType.includes("text/html")) {
      return null;
    }

    const lastSlash = modelUrl.lastIndexOf("/");
    const rootUrl = lastSlash >= 0 ? modelUrl.slice(0, lastSlash + 1) : "/";
    const fileName = lastSlash >= 0 ? modelUrl.slice(lastSlash + 1) : modelUrl;

    const result = await SceneLoader.ImportMeshAsync("", rootUrl, fileName, scene);
    if (result.meshes.length === 0) {
      return null;
    }

    const trackPivot = new TransformNode("glb-track-pivot", scene);
    trackPivot.parent = parentRoot;

    const modelHolder = new TransformNode("glb-holder", scene);
    modelHolder.parent = trackPivot;

    for (const rootMesh of result.meshes) {
      if (!rootMesh.parent) {
        rootMesh.parent = modelHolder;
      }
    }

    // Rotate 180deg around Y so glTF +Z facing bust looks straight at our -Z camera.
    modelHolder.rotation.y = Math.PI;

    // Normalize bounding box to frame the bust dramatically inside the hangar viewport
    let min = new Vector3(Infinity, Infinity, Infinity);
    let max = new Vector3(-Infinity, -Infinity, -Infinity);
    modelHolder.computeWorldMatrix(true);
    for (const mesh of result.meshes) {
      if (mesh.getTotalVertices() === 0) continue;
      mesh.computeWorldMatrix(true);
      const bb = mesh.getBoundingInfo().boundingBox;
      min = Vector3.Minimize(min, bb.minimumWorld);
      max = Vector3.Maximize(max, bb.maximumWorld);
    }

    const size = max.subtract(min);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scaleFactor = 5.4 / maxDim;
    const center = min.add(max).scale(0.5);
    modelHolder.scaling.setAll(scaleFactor);
    modelHolder.position.set(
      -center.x * scaleFactor,
      -center.y * scaleFactor + 0.2,
      -center.z * scaleFactor,
    );

    const armorMats: PBRMaterial[] = [];
    const armorMeshes: AbstractMesh[] = [];
    const lineMeshes: AbstractMesh[] = [];
    for (const mesh of result.meshes) {
      if (mesh.getTotalVertices() === 0) continue;
      // Skinned bounds stay at the bind pose, so never let the roar get frustum-culled.
      mesh.alwaysSelectAsActiveMesh = true;
      const matName = mesh.material?.name ?? "";
      if (matName.includes("cad_edge")) {
        // Crease lines share the hull's vertices and skin, so they deform with it.
        mesh.isPickable = false;
        mesh.material = matName.includes("glow")
          ? lineMats.glow
          : matName.includes("head")
            ? lineMats.head
            : lineMats.body;
        lineMeshes.push(mesh);
      } else if (mesh.material instanceof PBRMaterial) {
        armorMeshes.push(mesh);
        if (!armorMats.includes(mesh.material)) armorMats.push(mesh.material);
      }
    }

    const hull = armorMeshes[0];
    // A phone-sized canvas gets a coarser grid: the lines would crowd each other, and the cut costs less to build.
    const narrow = (scene.getEngine().getRenderingCanvas()?.clientWidth ?? 1024) < 700;
    const sections =
      hull instanceof Mesh ? buildSectionLines(hull, lineMats.fine, narrow ? 0.66 : 1) : null;
    if (sections) lineMeshes.push(sections);

    const animGroup =
      result.animationGroups.find((g) => /(roar|anim|berserk|open)/i.test(g.name)) ??
      result.animationGroups[0] ??
      null;
    animGroup?.stop();

    return {
      trackPivot,
      jawPivot: null, // Jaw and head are driven by the skeletal `anim` clip
      armorMats,
      armorMeshes,
      lineMeshes,
      animGroup,
      modelSource: "glb",
    };
  } catch {
    return null;
  }
}

/**
 * Wireframe silhouette fallback if /models/unit01.glb cannot be fetched.
 */
function buildWireframeProxy(
  scene: Scene,
  parentRoot: TransformNode,
  mats: {
    hullBody: StandardMaterial;
    wireBody: StandardMaterial;
    wireGlow: StandardMaterial;
    glowCore: StandardMaterial;
  },
): WireframeRig {
  const trackPivot = new TransformNode("proxy-track-pivot", scene);
  trackPivot.parent = parentRoot;

  const addPart = (mesh: Mesh, parent: TransformNode, wire: StandardMaterial) => {
    mesh.parent = parent;
    stylizeMeshWireframe(mesh, mats.hullBody, wire);
    return mesh;
  };

  const cranium = MeshBuilder.CreateBox("cranium", { width: 1.4, height: 1.0, depth: 1.9 }, scene);
  cranium.position.set(0, 0.7, 0);
  addPart(cranium, trackPivot, mats.wireBody);

  const horn = MeshBuilder.CreateCylinder(
    "horn",
    { diameterTop: 0.04, diameterBottom: 0.34, height: 1.85, tessellation: 4 },
    scene,
  );
  horn.position.set(0, 1.85, -0.75);
  horn.rotation.x = -0.5;
  horn.scaling.set(0.55, 1, 1.15);
  addPart(horn, trackPivot, mats.wireGlow);

  const jawPivot = new TransformNode("proxy-jaw-pivot", scene);
  jawPivot.position.set(0, 0.08, 0.2);
  jawPivot.parent = trackPivot;

  const jaw = MeshBuilder.CreateBox("jaw", { width: 1.0, height: 0.36, depth: 1.4 }, scene);
  jaw.position.set(0, -0.22, -0.68);
  addPart(jaw, jawPivot, mats.wireGlow);

  for (const side of [-1, 1]) {
    const eye = MeshBuilder.CreateBox(
      `eye-${side}`,
      { width: 0.34, height: 0.12, depth: 0.08 },
      scene,
    );
    eye.position.set(side * 0.38, 0.65, -0.98);
    eye.rotation.z = side * 0.22;
    eye.material = mats.glowCore;
    eye.parent = trackPivot;
  }

  return {
    trackPivot,
    jawPivot,
    armorMats: [],
    armorMeshes: [],
    lineMeshes: [],
    animGroup: null,
    modelSource: "proxy",
  };
}

/**
 * Lazy-loaded Babylon.js Unit-01 wireframe stage (WebGPU preferred, WebGL2 fallback).
 */
export async function mountUnit01Stage(
  canvas: HTMLCanvasElement,
  options: Unit01StageOptions = {},
): Promise<Unit01StageHandle> {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const modelUrl = options.modelUrl ?? "/models/unit01.glb";

  let engine: Engine | WebGPUEngine;
  let backend: "webgpu" | "webgl" = "webgl";

  let canUseWebGPU = false;
  try {
    canUseWebGPU = await WebGPUEngine.IsSupportedAsync;
  } catch {
    canUseWebGPU = false;
  }

  if (canUseWebGPU) {
    try {
      const gpuEngine = new WebGPUEngine(canvas, { antialias: true });
      await gpuEngine.initAsync();
      engine = gpuEngine;
      backend = "webgpu";
    } catch {
      engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true });
    }
  } else {
    engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true });
  }

  // Babylon re-applies this to the canvas on every pointer move; its default of 1 would put the canvas
  // ahead of the skip link in the Tab order.
  engine.canvasTabIndex = 0;
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.75));

  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.012, 0.012, 0.02, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.032;
  scene.fogColor = Color3.FromHexString("#05040b");

  const getAspect = (): number => canvas.clientWidth / Math.max(canvas.clientHeight, 1);

  // The canvas is the model's own area at every width (the stacked layout puts the panels below it), so the
  // camera always aims at the head; narrow canvases only centre it and pull back to keep the pylons in frame.
  const getResponsiveTarget = (): Vector3 => new Vector3(0, getAspect() > 1.25 ? 0.22 : 0.62, 0);

  const getResponsiveRadius = (): number => Math.min(10.2, 4.55 * Math.max(1, 1.6 / getAspect()));

  // Three-quarter view (snout angled left) from the head's own height. The original's slightly-from-below beta
  // looked level on its head; on this taller bust the same beta sat well under the chin and looked up at it.
  const defaultAlpha = -Math.PI / 2 + 0.62;
  const defaultBeta = Math.PI / 2 - 0.1;

  const camera = new ArcRotateCamera(
    "unit01-cam",
    defaultAlpha,
    defaultBeta,
    getResponsiveRadius(),
    getResponsiveTarget(),
    scene,
  );
  camera.attachControl(canvas, true);
  camera.lowerRadiusLimit = 3.1;
  camera.upperRadiusLimit = 10.5;
  camera.lowerBetaLimit = 0.7;
  camera.upperBetaLimit = Math.PI / 1.65;
  camera.wheelPrecision = 40;
  camera.panningSensibility = 0;

  // No lights: every material in the scene is unlit and glows by its emissive colour.

  // Hidden-line vector materials, used only by the proxy silhouette when the .glb is unavailable
  const hullBody = makeHollowOccluderMat(scene, "eva-hollow-body");
  const glowCore = new StandardMaterial("eva-glow-core", scene);
  glowCore.disableLighting = true;
  glowCore.emissiveColor = Color3.FromHexString("#39ff14");
  glowCore.zOffset = 1.5;

  const lineBody = makeLineMat(scene, "cad-line-body", "#8e4dff");
  const lineHead = makeLineMat(scene, "cad-line-head", "#c496ff");
  const lineGlow = makeLineMat(scene, "cad-line-glow", "#ff8000");
  // Detail lines: the plane-section grid over the hull, drawn fainter so the crease lines still carry the shape.
  const lineFine = makeLineMat(scene, "cad-line-fine", "#8e4dff", 0.5);

  const wireBody = makeWireMat(scene, "wire-body", "#7d3cff", 0.68);
  const wireGlow = makeWireMat(scene, "wire-glow", "#ff7700", 0.95);

  // Retro vector hangar grid & octagonal AT-Field rings
  const gridLines: Vector3[][] = [];
  const gridExtent = 14;
  const floorY = -3.1;
  for (let i = -gridExtent; i <= gridExtent; i += 1.4) {
    gridLines.push([new Vector3(i, floorY, -10), new Vector3(i, floorY, 12)]);
    gridLines.push([new Vector3(-gridExtent, floorY, i), new Vector3(gridExtent, floorY, i)]);
  }
  const floorGrid = MeshBuilder.CreateLineSystem("hangar-grid", { lines: gridLines }, scene);
  floorGrid.color = Color3.FromHexString("#5b22c9");
  floorGrid.alpha = 0.5;

  const atFieldRoot = new TransformNode("at-field-root", scene);
  atFieldRoot.position.set(0, 0.55, 2.6);

  const atOuterRoot = new TransformNode("at-outer-root", scene);
  atOuterRoot.parent = atFieldRoot;
  const atInnerRoot = new TransformNode("at-inner-root", scene);
  atInnerRoot.parent = atFieldRoot;

  const atRingMat = makeWireMat(scene, "at-ring", "#ff6a00", 0.36);
  const atRingOuter = MeshBuilder.CreateTorus(
    "at-outer",
    { diameter: 5.8, thickness: 0.06, tessellation: 8 },
    scene,
  );
  atRingOuter.rotation.x = Math.PI / 2;
  atRingOuter.material = atRingMat;
  atRingOuter.parent = atOuterRoot;

  const atRingInner = MeshBuilder.CreateTorus(
    "at-inner",
    { diameter: 3.9, thickness: 0.05, tessellation: 8 },
    scene,
  );
  atRingInner.rotation.x = Math.PI / 2;
  atRingInner.material = atRingMat;
  atRingInner.parent = atInnerRoot;

  const evaRoot = new TransformNode("eva-root", scene);
  const rig =
    (await tryLoadExternalGlb(scene, evaRoot, modelUrl, {
      body: lineBody,
      head: lineHead,
      glow: lineGlow,
      fine: lineFine,
    })) ??
    buildWireframeProxy(scene, evaRoot, {
      hullBody,
      wireBody,
      wireGlow,
      glowCore,
    });

  // Eyes and armour accents bloom; the bloom swells with the roar.
  const glow = new GlowLayer("unit01-glow", scene, { mainTextureRatio: 0.5, blurKernelSize: 48 });
  glow.intensity = GLOW_IDLE;
  for (const mesh of rig.lineMeshes) glow.addExcludedMesh(mesh as Mesh);

  // The bust is always drawn as a wireframe: the hull is a void-black occluder that still shows the glowing
  // eyes and accents (the armour's emissive map), and the crease lines are drawn over it.
  // A PBR clone, because PBR multiplies the emissive map by emissiveColor (StandardMaterial adds them).
  const wireHull = rig.armorMats[0]?.clone("eva-wire-hull") ?? null;
  if (wireHull) {
    wireHull.unlit = true;
    wireHull.albedoColor = Color3.FromHexString("#030206");
    wireHull.zOffset = 2.5;
    wireHull.zOffsetUnits = 2.0;
  }
  for (const mesh of rig.armorMeshes) mesh.material = wireHull;

  // Skeletal roar & idle playback helpers for the 18s `anim` clip:
  // the roar window (62%-91%) starts on the clench before the jaw snaps open and ends back in the
  // snarling idle pose; Babylon animation blending smooths the hand-over to the idle loop (0%-34%).
  if (rig.animGroup) {
    rig.animGroup.enableBlending = true;
    rig.animGroup.blendingSpeed = 0.06;
  }

  const animSpan = rig.animGroup ? Math.max(rig.animGroup.to - rig.animGroup.from, 0.01) : 1;
  const animFrom = rig.animGroup?.from ?? 0;
  const ROAR_START_RATIO = 0.62;
  const ROAR_END_RATIO = 0.91;
  const ROAR_SPEED = 1.45;
  const ROAR_DURATION_MS = rig.animGroup
    ? Math.round(((ROAR_END_RATIO - ROAR_START_RATIO) * 18_000) / ROAR_SPEED)
    : 2600;

  const MIN_COOLDOWN_MS = 6_000;
  const MAX_COOLDOWN_MS = 15_000;
  const randomCooldownMs = () =>
    MIN_COOLDOWN_MS + Math.random() * (MAX_COOLDOWN_MS - MIN_COOLDOWN_MS);

  let roarStartMs = performance.now();
  let nextRoarAllowedAt = roarStartMs + ROAR_DURATION_MS + randomCooldownMs();
  let isInitialEntrance = true;
  let playingIdleLoop = false;

  const startRoarClip = () => {
    if (!rig.animGroup || reducedMotion) return;
    playingIdleLoop = false;
    rig.animGroup.stop();
    rig.animGroup.start(
      false,
      ROAR_SPEED,
      animFrom + animSpan * ROAR_START_RATIO,
      animFrom + animSpan * ROAR_END_RATIO,
      false,
    );
  };

  const startIdleClip = () => {
    if (!rig.animGroup || playingIdleLoop || reducedMotion) return;
    playingIdleLoop = true;
    rig.animGroup.stop();
    rig.animGroup.start(true, 0.85, animFrom + animSpan * 0.0, animFrom + animSpan * 0.34, false);
  };

  // Roar immediately on load!
  startRoarClip();

  const triggerRoar = () => {
    const now = performance.now();
    if (now < nextRoarAllowedAt) {
      return;
    }
    roarStartMs = now;
    nextRoarAllowedAt = now + ROAR_DURATION_MS + randomCooldownMs();
    isInitialEntrance = false;
    startRoarClip();
  };

  const resetCamera = () => {
    camera.alpha = defaultAlpha;
    camera.beta = defaultBeta;
    camera.radius = getResponsiveRadius();
    camera.target = getResponsiveTarget();
  };

  let pointerX = 0;
  let pointerY = 0;
  let hasPointer = false;
  let smoothYaw = 0;
  let smoothPitch = 0;
  let downX = 0;
  let downY = 0;

  const onPointerMove = (e: PointerEvent) => {
    pointerX = clamp((e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1, -1, 1);
    pointerY = clamp((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1, -1, 1);
    hasPointer = true;
  };

  const onCanvasDown = (e: PointerEvent) => {
    downX = e.clientX;
    downY = e.clientY;
  };

  const onCanvasUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) < 8) {
      triggerRoar();
    }
  };

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  canvas.addEventListener("pointerdown", onCanvasDown, { passive: true });
  canvas.addEventListener("pointerup", onCanvasUp, { passive: true });

  const surge = new Vector3();
  let autoRadius = camera.radius;
  const onResize = () => {
    engine.resize();
    camera.target = getResponsiveTarget();
    // Follow the new aspect unless the visitor has zoomed by hand.
    const nextRadius = getResponsiveRadius();
    if (Math.abs(camera.radius - autoRadius) < 0.05) camera.radius = nextRadius;
    autoRadius = nextRadius;
  };
  window.addEventListener("resize", onResize);

  let lastTelemetryAt = 0;
  let smoothRoarIntensity = 0;
  let lastFrameMs = performance.now();
  const baseBodyWire = Color3.FromHexString("#8e4dff");
  const baseHeadWire = Color3.FromHexString("#c496ff");
  const baseGlowCore = Color3.FromHexString("#39ff14");
  const berserkAmber = Color3.FromHexString("#ff7300");
  const berserkCrimson = Color3.FromHexString("#ff2600");

  scene.registerBeforeRender(() => {
    const now = performance.now();
    const dt = Math.min((now - lastFrameMs) / 1000, 0.05);
    lastFrameMs = now;
    const sec = now / 1000;
    const roarElapsed = now - roarStartMs;
    const roarProgress = clamp(roarElapsed / ROAR_DURATION_MS, 0, 1);
    const isRoarWindow = roarElapsed >= 0 && roarProgress < 1;

    if (!isRoarWindow && rig.animGroup && !playingIdleLoop) {
      startIdleClip();
    }

    // Fast berserk snap-in, sustained peak, then a long smooth cool-down tail back to normal
    let targetRoar = 0;
    if (isRoarWindow) {
      if (roarProgress < 0.12) {
        targetRoar = roarProgress / 0.12;
      } else if (roarProgress < 0.56) {
        targetRoar = 1;
      } else {
        const cool = (roarProgress - 0.56) / 0.44;
        targetRoar = 1 - cool * cool * (3 - 2 * cool);
      }
    }
    const dampRate = targetRoar > smoothRoarIntensity ? 10.0 : 2.6;
    smoothRoarIntensity += (targetRoar - smoothRoarIntensity) * (1 - Math.exp(-dt * dampRate));
    const roarIntensity = smoothRoarIntensity < 0.004 ? 0 : smoothRoarIntensity;
    const isRoaring = roarIntensity > 0.22;

    // The roar thrusts the head at the viewer and settles back, as the original clip's neck did; this bust's
    // clip only opens the jaw. Toward the camera from the pivot, so it reads the same from any orbit.
    camera.position.subtractToRef(ROAR_PIVOT, surge);
    surge.scaleInPlace(reducedMotion ? 0 : roarIntensity * ROAR_SURGE);

    // Immediate snappy lunge out of the dark hangar on initial load
    let lungeZ = 0;
    if (isInitialEntrance && roarProgress < 1 && !reducedMotion) {
      const lungeEase = clamp(roarProgress / 0.16, 0, 1);
      lungeZ = Math.pow(1 - lungeEase, 3) * 2.4;
    }
    evaRoot.position.z = lungeZ + surge.z;

    const breath = reducedMotion ? 0 : Math.sin(sec * 1.6) * 0.05;
    const tremorX =
      isRoaring && !reducedMotion
        ? (Math.sin(sec * 58) * 0.032 + Math.cos(sec * 41) * 0.022) * roarIntensity
        : 0;
    const tremorY = isRoaring && !reducedMotion ? Math.cos(sec * 52) * 0.028 * roarIntensity : 0;

    evaRoot.position.x = tremorX + surge.x;
    evaRoot.position.y = breath + tremorY + surge.y;

    // Smooth cursor tracking on the bust pivot (additive to skeletal animation)
    const idleYaw = reducedMotion ? 0 : Math.sin(sec * 0.45) * 0.14;
    const targetYaw = hasPointer ? -pointerX * 0.34 : idleYaw;
    const targetPitch = hasPointer ? -pointerY * 0.14 : 0;
    smoothYaw += (targetYaw - smoothYaw) * 0.07;
    smoothPitch += (targetPitch - smoothPitch) * 0.07;

    rig.trackPivot.rotation.y = smoothYaw * (1 - roarIntensity * 0.55);
    rig.trackPivot.rotation.x = smoothPitch * (1 - roarIntensity * 0.55);

    if (rig.jawPivot) {
      rig.jawPivot.rotation.x = -0.04 - roarIntensity * 0.72;
    }

    // Eyes and green accents surge into berserk crimson during the roar. The emissive map holds the idle
    // colours, so the tint is a per-channel gain: it starves green and overdrives red.
    if (wireHull)
      Color3.LerpToRef(EMISSIVE_IDLE, EMISSIVE_BERSERK, roarIntensity, wireHull.emissiveColor);
    glow.intensity = GLOW_IDLE + roarIntensity * (GLOW_BERSERK - GLOW_IDLE);
    Color3.LerpToRef(baseBodyWire, berserkCrimson, roarIntensity * 0.6, lineBody.emissiveColor);
    lineFine.emissiveColor.copyFrom(lineBody.emissiveColor);
    Color3.LerpToRef(baseHeadWire, berserkAmber, roarIntensity * 0.65, lineHead.emissiveColor);
    Color3.LerpToRef(baseBodyWire, berserkCrimson, roarIntensity * 0.55, wireBody.emissiveColor);
    Color3.LerpToRef(baseGlowCore, berserkCrimson, roarIntensity * 0.85, glowCore.emissiveColor);

    const ringPulse = reducedMotion ? 0 : Math.sin(sec * 2.1) * 0.03;
    const ringScale = 1 + roarIntensity * 0.45 + ringPulse;
    atFieldRoot.scaling.set(ringScale, ringScale, 1);
    atRingMat.alpha = 0.24 + roarIntensity * 0.62;
    if (!reducedMotion) {
      atOuterRoot.rotation.z = sec * (0.14 + roarIntensity * 0.7);
      atInnerRoot.rotation.z = -sec * (0.2 + roarIntensity * 0.95) + Math.PI / 8;
    }

    if (options.onTelemetry && now - lastTelemetryAt > 100) {
      lastTelemetryAt = now;
      const state: Unit01State = isRoaring ? "BERSERK" : hasPointer ? "TRACKING" : "STANDBY";
      const syncRatio = isRoaring ? 99.8 + roarIntensity * 300.2 : 98.4 + Math.sin(sec * 1.3) * 1.1;
      options.onTelemetry({
        state,
        syncRatio: Number(syncRatio.toFixed(1)),
        yawDeg: Math.round((rig.trackPivot.rotation.y * 180) / Math.PI),
        pitchDeg: Math.round((rig.trackPivot.rotation.x * 180) / Math.PI),
      });
    }
  });

  engine.runRenderLoop(() => {
    scene.render();
  });

  return {
    backend,
    modelSource: rig.modelSource,
    triggerRoar,
    resetCamera,
    dispose: () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onCanvasDown);
      canvas.removeEventListener("pointerup", onCanvasUp);
      scene.dispose();
      engine.dispose();
    },
  };
}
