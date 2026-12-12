import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Engine } from "@babylonjs/core/Engines/engine";
import { WebGPUEngine } from "@babylonjs/core/Engines/webgpuEngine";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { MorphTarget } from "@babylonjs/core/Morph/morphTarget";
import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import { Scene } from "@babylonjs/core/scene";
import "@babylonjs/loaders/glTF/2.0/glTFLoader";

export type Unit01State = "ROARING" | "TRACKING" | "STANDBY";
export type Unit01ModelSource = "glb" | "proxy";

export interface Unit01Telemetry {
  state: Unit01State;
  syncRatio: number;
  yawDeg: number;
  pitchDeg: number;
}

export interface Unit01StageOptions {
  /** Path to an existing Unit-01 .glb model in public/. Defaults to /models/unit01.glb. */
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
  headPivot: TransformNode;
  jawPivot: TransformNode | null;
  roarMorphTargets: MorphTarget[];
  roarAnimGroup: AnimationGroup | null;
  modelSource: Unit01ModelSource;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function makeWireMat(scene: Scene, name: string, colorHex: string, alpha = 0.92): StandardMaterial {
  const mat = new StandardMaterial(name, scene);
  mat.wireframe = true;
  mat.disableLighting = true;
  mat.emissiveColor = Color3.FromHexString(colorHex);
  mat.alpha = alpha;
  return mat;
}

function makeHullMat(
  scene: Scene,
  name: string,
  diffuseHex: string,
  emissiveHex: string,
): StandardMaterial {
  const mat = new StandardMaterial(name, scene);
  mat.diffuseColor = Color3.FromHexString(diffuseHex);
  mat.emissiveColor = Color3.FromHexString(emissiveHex);
  mat.specularColor = Color3.FromHexString("#161028");
  mat.zOffset = 1.5; // Push dark occlusion hull slightly behind wireframe lines for clean hidden-line CRT look
  mat.alpha = 0.92;
  return mat;
}

/**
 * Wraps any mesh (from an imported .glb or fallback proxy) in a dual-pass
 * hidden-line CRT wireframe hologram: dark inner occlusion hull + glowing wireframe shell.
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
  wireOverlay.position.set(0, 0, 0);
  wireOverlay.rotation.set(0, 0, 0);
  wireOverlay.rotationQuaternion = null;
  wireOverlay.scaling.set(1.004, 1.004, 1.004);
  wireOverlay.parent = mesh;
}

async function tryLoadExternalGlb(
  scene: Scene,
  parentRoot: TransformNode,
  modelUrl: string,
  mats: {
    hullDark: StandardMaterial;
    wirePurple: StandardMaterial;
    wireGreen: StandardMaterial;
    wireAmber: StandardMaterial;
  },
): Promise<WireframeRig | null> {
  try {
    // Lightweight HEAD check avoids noisy Babylon parse errors when user hasn't dropped a .glb yet.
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

    const headPivot = new TransformNode("glb-head-pivot", scene);
    headPivot.parent = parentRoot;

    const modelHolder = new TransformNode("glb-holder", scene);
    modelHolder.parent = headPivot;

    for (const rootMesh of result.meshes) {
      if (!rootMesh.parent) {
        rootMesh.parent = modelHolder;
      }
    }

    // Normalize bounding box to fit the NERV hangar frame cleanly (~4.4 units tall)
    let min = new Vector3(Infinity, Infinity, Infinity);
    let max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const mesh of result.meshes) {
      mesh.computeWorldMatrix(true);
      const bb = mesh.getBoundingInfo().boundingBox;
      min = Vector3.Minimize(min, bb.minimumWorld);
      max = Vector3.Maximize(max, bb.maximumWorld);
    }

    const size = max.subtract(min);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scaleFactor = 4.4 / maxDim;
    const center = min.add(max).scale(0.5);
    modelHolder.scaling.setAll(scaleFactor);
    modelHolder.position = center.scale(-scaleFactor);
    modelHolder.position.y += 0.35;

    // Discover optional jaw node, morph targets, and roar animation clips automatically
    let jawPivot: TransformNode | null = null;
    const roarMorphTargets: MorphTarget[] = [];

    for (const node of [...result.transformNodes, ...result.meshes]) {
      const lower = node.name.toLowerCase();
      if (!jawPivot && /(jaw|mandible|chin|mouth_low|lower_jaw)/.test(lower)) {
        jawPivot = node;
      }
    }

    for (const mesh of result.meshes) {
      const lower = mesh.name.toLowerCase();
      const wireMat = /(eye|visor|optic|core|mouth|teeth|horn)/.test(lower)
        ? mats.wireAmber
        : /(green|chin|stripe|trim|jaw)/.test(lower)
          ? mats.wireGreen
          : mats.wirePurple;
      stylizeMeshWireframe(mesh, mats.hullDark, wireMat);

      if (mesh.morphTargetManager) {
        for (let i = 0; i < mesh.morphTargetManager.numTargets; i++) {
          const target = mesh.morphTargetManager.getTarget(i);
          if (/(roar|mouth|jaw|open)/.test(target.name.toLowerCase())) {
            roarMorphTargets.push(target);
          }
        }
      }
    }

    const roarAnimGroup =
      result.animationGroups.find((g) => /(roar|mouth|jaw|berserk|open)/i.test(g.name)) ??
      result.animationGroups[0] ??
      null;
    roarAnimGroup?.stop();

    return {
      headPivot,
      jawPivot,
      roarMorphTargets,
      roarAnimGroup,
      modelSource: "glb",
    };
  } catch {
    return null;
  }
}

/**
 * Wireframe-ish Unit-01 silhouette proxy used automatically when /models/unit01.glb
 * is not yet present in apps/web/public/models/.
 */
function buildWireframeProxy(
  scene: Scene,
  parentRoot: TransformNode,
  mats: {
    hullDark: StandardMaterial;
    wirePurple: StandardMaterial;
    wireGreen: StandardMaterial;
    wireAmber: StandardMaterial;
    eyeMat: StandardMaterial;
    throatGlowMat: StandardMaterial;
  },
): WireframeRig {
  const torso = new TransformNode("proxy-torso", scene);
  torso.parent = parentRoot;

  const addPart = (mesh: Mesh, parent: TransformNode, wire: StandardMaterial) => {
    mesh.parent = parent;
    stylizeMeshWireframe(mesh, mats.hullDark, wire);
    return mesh;
  };

  // Angular torso & shoulder pylons silhouette
  const chest = MeshBuilder.CreateBox("chest", { width: 2.4, height: 1.5, depth: 1.4 }, scene);
  chest.position.set(0, -1.75, 0.25);
  addPart(chest, torso, mats.wirePurple);

  for (const side of [-1, 1]) {
    const pylon = MeshBuilder.CreateBox(
      `pylon-${side}`,
      { width: 0.52, height: 3.1, depth: 1.15 },
      scene,
    );
    pylon.position.set(side * 2.15, 0.15, 0.35);
    pylon.rotation.z = -side * 0.1;
    addPart(pylon, torso, mats.wirePurple);

    const pylonAccent = MeshBuilder.CreateBox(
      `pylon-accent-${side}`,
      { width: 0.56, height: 1.5, depth: 0.2 },
      scene,
    );
    pylonAccent.position.set(side * 2.1, 0.05, -0.22);
    pylonAccent.rotation.z = -side * 0.1;
    addPart(pylonAccent, torso, mats.wireGreen);
  }

  // Articulated Head Pivot
  const headPivot = new TransformNode("proxy-head-pivot", scene);
  headPivot.position.set(0, 0.25, 0.05);
  headPivot.parent = torso;

  const cranium = MeshBuilder.CreateBox(
    "cranium",
    { width: 1.32, height: 0.96, depth: 1.9 },
    scene,
  );
  cranium.position.set(0, 0.62, 0.05);
  addPart(cranium, headPivot, mats.wirePurple);

  const snout = MeshBuilder.CreateBox("snout", { width: 1.02, height: 0.52, depth: 0.92 }, scene);
  snout.position.set(0, 0.34, -0.82);
  snout.rotation.x = 0.14;
  addPart(snout, headPivot, mats.wirePurple);

  const horn = MeshBuilder.CreateCylinder(
    "horn",
    { diameterTop: 0.03, diameterBottom: 0.34, height: 1.95, tessellation: 4 },
    scene,
  );
  horn.position.set(0, 1.9, -0.84);
  horn.rotation.x = -0.52;
  horn.rotation.y = Math.PI / 4;
  horn.scaling.set(0.55, 1, 1.15);
  addPart(horn, headPivot, mats.wireGreen);

  for (const side of [-1, 1]) {
    const fin = MeshBuilder.CreateBox(
      `fin-${side}`,
      { width: 0.16, height: 0.72, depth: 1.6 },
      scene,
    );
    fin.position.set(side * 0.78, 0.65, 0.42);
    fin.rotation.y = side * 0.2;
    fin.rotation.x = -0.22;
    addPart(fin, headPivot, mats.wirePurple);

    const eye = MeshBuilder.CreateBox(
      `eye-${side}`,
      { width: 0.36, height: 0.11, depth: 0.08 },
      scene,
    );
    eye.position.set(side * 0.38, 0.56, -1.04);
    eye.rotation.z = side * 0.24;
    eye.material = mats.eyeMat;
    eye.parent = headPivot;
  }

  // Glowing throat core + upper teeth
  const throat = MeshBuilder.CreateSphere("throat", { diameter: 0.5, segments: 6 }, scene);
  throat.position.set(0, -0.02, -0.18);
  throat.material = mats.throatGlowMat;
  throat.parent = headPivot;

  for (let i = 0; i < 6; i++) {
    const x = -0.32 + i * 0.128;
    const isFang = i === 0 || i === 5;
    const tooth = MeshBuilder.CreateCylinder(
      `u-tooth-${i}`,
      { diameterTop: 0.08, diameterBottom: 0.015, height: isFang ? 0.24 : 0.16, tessellation: 4 },
      scene,
    );
    tooth.position.set(x, isFang ? -0.03 : 0.01, -1.08 + Math.abs(x) * 0.34);
    tooth.material = mats.wireAmber;
    tooth.parent = headPivot;
  }

  // Hinged Lower Jaw (negative rotation.x opens mouth wide)
  const jawPivot = new TransformNode("proxy-jaw-pivot", scene);
  jawPivot.position.set(0, 0.04, 0.22);
  jawPivot.parent = headPivot;

  const jaw = MeshBuilder.CreateBox("jaw", { width: 0.96, height: 0.32, depth: 1.36 }, scene);
  jaw.position.set(0, -0.22, -0.68);
  addPart(jaw, jawPivot, mats.wirePurple);

  const chin = MeshBuilder.CreateBox("chin", { width: 0.72, height: 0.34, depth: 0.48 }, scene);
  chin.position.set(0, -0.28, -1.22);
  chin.rotation.x = -0.22;
  addPart(chin, jawPivot, mats.wireGreen);

  for (let i = 0; i < 6; i++) {
    const x = -0.28 + i * 0.112;
    const isFang = i === 0 || i === 5;
    const tooth = MeshBuilder.CreateCylinder(
      `l-tooth-${i}`,
      { diameterTop: 0.015, diameterBottom: 0.08, height: isFang ? 0.22 : 0.15, tessellation: 4 },
      scene,
    );
    tooth.position.set(x, isFang ? 0.07 : 0.04, -1.24 + Math.abs(x) * 0.32);
    tooth.material = mats.wireAmber;
    tooth.parent = jawPivot;
  }

  return {
    headPivot,
    jawPivot,
    roarMorphTargets: [],
    roarAnimGroup: null,
    modelSource: "proxy",
  };
}

/**
 * Lazy-loaded Babylon.js Unit-01 wireframe-ish stage (WebGPU preferred, WebGL2 fallback).
 * Loads an existing .glb model from /models/unit01.glb when present and applies a
 * retro NERV tactical wireframe hologram pass; falls back cleanly to a wireframe proxy.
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

  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.75));

  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.014, 0.014, 0.022, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.036;
  scene.fogColor = Color3.FromHexString("#06050c");

  const getResponsiveTarget = (): Vector3 => {
    const aspect = canvas.clientWidth / Math.max(canvas.clientHeight, 1);
    return aspect > 1.25 ? new Vector3(-0.75, 0.4, 0) : new Vector3(0, -0.15, 0);
  };

  const getResponsiveRadius = (): number => {
    const aspect = canvas.clientWidth / Math.max(canvas.clientHeight, 1);
    return aspect > 1.25 ? 7.4 : 8.4;
  };

  const defaultAlpha = -Math.PI / 2 + 0.14;
  const defaultBeta = Math.PI / 2.15;

  const camera = new ArcRotateCamera(
    "unit01-cam",
    defaultAlpha,
    defaultBeta,
    getResponsiveRadius(),
    getResponsiveTarget(),
    scene,
  );
  camera.attachControl(canvas, true);
  camera.lowerRadiusLimit = 4.6;
  camera.upperRadiusLimit = 12.0;
  camera.lowerBetaLimit = 0.85;
  camera.upperBetaLimit = Math.PI / 1.75;
  camera.wheelPrecision = 40;
  camera.panningSensibility = 0;

  // Atmospheric CRT hangar lights
  const hemi = new HemisphericLight("hemi", new Vector3(0, 1, -0.2), scene);
  hemi.intensity = 0.35;
  hemi.diffuse = Color3.FromHexString("#6b2cf5");

  const rimGreen = new DirectionalLight("rim-green", new Vector3(-0.85, 0.25, -0.45), scene);
  rimGreen.intensity = 0.9;
  rimGreen.diffuse = Color3.FromHexString("#39ff14");

  const roarLight = new PointLight("roar-light", new Vector3(0, 0.2, -1.1), scene);
  roarLight.diffuse = Color3.FromHexString("#ff3c00");
  roarLight.intensity = 0;
  roarLight.range = 8;

  // Dual-pass wireframe hologram materials
  const hullDark = makeHullMat(scene, "eva-hull-dark", "#100821", "#070312");
  const wirePurple = makeWireMat(scene, "wire-purple", "#8e55ff", 0.92);
  const wireGreen = makeWireMat(scene, "wire-green", "#39ff14", 0.95);
  const wireAmber = makeWireMat(scene, "wire-amber", "#ff6a00", 0.95);
  const eyeMat = new StandardMaterial("eva-eye", scene);
  eyeMat.disableLighting = true;
  eyeMat.emissiveColor = Color3.FromHexString("#ffb700");

  const throatGlowMat = makeWireMat(scene, "eva-throat", "#ff3b00", 0.85);

  // Retro vector hangar grid & AT-Field octagonal rings
  const gridLines: Vector3[][] = [];
  const gridExtent = 14;
  const floorY = -3.3;
  for (let i = -gridExtent; i <= gridExtent; i += 1.4) {
    gridLines.push([new Vector3(i, floorY, -10), new Vector3(i, floorY, 12)]);
    gridLines.push([new Vector3(-gridExtent, floorY, i), new Vector3(gridExtent, floorY, i)]);
  }
  const floorGrid = MeshBuilder.CreateLineSystem("hangar-grid", { lines: gridLines }, scene);
  floorGrid.color = Color3.FromHexString("#5e24cc");
  floorGrid.alpha = 0.55;

  const atFieldRoot = new TransformNode("at-field-root", scene);
  atFieldRoot.position.set(0, 0.65, 2.4);

  const atRingMat = makeWireMat(scene, "at-ring", "#ff6a00", 0.4);
  const atRingOuter = MeshBuilder.CreateTorus(
    "at-outer",
    { diameter: 5.5, thickness: 0.08, tessellation: 8 },
    scene,
  );
  atRingOuter.rotation.x = Math.PI / 2;
  atRingOuter.material = atRingMat;
  atRingOuter.parent = atFieldRoot;

  const atRingInner = MeshBuilder.CreateTorus(
    "at-inner",
    { diameter: 3.6, thickness: 0.06, tessellation: 8 },
    scene,
  );
  atRingInner.rotation.x = Math.PI / 2;
  atRingInner.rotation.y = Math.PI / 8;
  atRingInner.material = atRingMat;
  atRingInner.parent = atFieldRoot;

  // Load external .glb first; fall back to wireframe proxy if not yet provided
  const evaRoot = new TransformNode("eva-root", scene);
  const rig =
    (await tryLoadExternalGlb(scene, evaRoot, modelUrl, {
      hullDark,
      wirePurple,
      wireGreen,
      wireAmber,
    })) ??
    buildWireframeProxy(scene, evaRoot, {
      hullDark,
      wirePurple,
      wireGreen,
      wireAmber,
      eyeMat,
      throatGlowMat,
    });

  // Interactivity: pointer tracking, click-to-roar, entrance roar
  let pointerX = 0;
  let pointerY = 0;
  let hasPointer = false;
  let smoothHeadYaw = 0;
  let smoothHeadPitch = 0;

  let roarStartMs = performance.now();
  let isInitialEntrance = true;
  const ROAR_DURATION_MS = 2250;

  const triggerRoar = () => {
    roarStartMs = performance.now();
    isInitialEntrance = false;
    if (rig.roarAnimGroup) {
      rig.roarAnimGroup.stop();
      rig.roarAnimGroup.start(false, 1.0);
    }
  };

  if (rig.roarAnimGroup) {
    rig.roarAnimGroup.start(false, 1.0);
  }

  const resetCamera = () => {
    camera.alpha = defaultAlpha;
    camera.beta = defaultBeta;
    camera.radius = getResponsiveRadius();
    camera.target = getResponsiveTarget();
  };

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

  const onResize = () => {
    engine.resize();
    camera.target = getResponsiveTarget();
  };
  window.addEventListener("resize", onResize);

  let lastTelemetryAt = 0;
  const basePurple = Color3.FromHexString("#8e55ff");
  const berserkRed = Color3.FromHexString("#ff2e00");
  const baseEye = Color3.FromHexString("#ffb700");

  scene.registerBeforeRender(() => {
    const now = performance.now();
    const sec = now / 1000;
    const roarElapsed = now - roarStartMs;
    const roarProgress = clamp(roarElapsed / ROAR_DURATION_MS, 0, 1);
    const isRoaring = roarElapsed >= 0 && roarProgress < 1;

    let roarIntensity = 0;
    if (isRoaring) {
      if (roarProgress < 0.2) {
        roarIntensity = roarProgress / 0.2;
      } else if (roarProgress < 0.68) {
        roarIntensity = 1;
      } else {
        roarIntensity = 1 - (roarProgress - 0.68) / 0.32;
      }
      roarIntensity = roarIntensity * roarIntensity * (3 - 2 * roarIntensity);
    }

    // Lunge in on load
    if (isInitialEntrance && roarProgress < 1) {
      const lungeEase = clamp(roarProgress / 0.32, 0, 1);
      const smoothLunge = 1 - Math.pow(1 - lungeEase, 3);
      evaRoot.position.z = (1 - smoothLunge) * 3.8 - roarIntensity * 0.45;
    } else {
      evaRoot.position.z = -roarIntensity * 0.45;
    }

    const breath = reducedMotion ? 0 : Math.sin(sec * 1.8) * 0.07;
    const tremorX =
      isRoaring && !reducedMotion
        ? (Math.sin(sec * 64) * 0.045 + Math.cos(sec * 47) * 0.03) * roarIntensity
        : 0;
    const tremorY = isRoaring && !reducedMotion ? Math.cos(sec * 58) * 0.04 * roarIntensity : 0;

    evaRoot.position.x = tremorX;
    evaRoot.position.y = breath + tremorY;

    // Cursor tracking + roar head tilt
    const targetYaw = hasPointer ? -pointerX * 0.42 : Math.sin(sec * 0.5) * 0.16;
    const targetPitch = hasPointer ? -pointerY * 0.22 : 0;
    smoothHeadYaw += (targetYaw - smoothHeadYaw) * 0.08;
    smoothHeadPitch += (targetPitch - smoothHeadPitch) * 0.08;

    rig.headPivot.rotation.y = smoothHeadYaw * (1 - roarIntensity * 0.7);
    rig.headPivot.rotation.x = smoothHeadPitch * (1 - roarIntensity * 0.6) + roarIntensity * 0.3;

    // Drive articulated jaw & morph targets
    const idleJawBreath = reducedMotion ? 0 : Math.sin(sec * 1.8 - 0.4) * 0.03;
    if (rig.jawPivot) {
      rig.jawPivot.rotation.x = -0.04 - roarIntensity * 0.72 + idleJawBreath;
    }
    for (const target of rig.roarMorphTargets) {
      target.influence = roarIntensity;
    }

    // Wireframe color surge during Berserk Roar (Unit-01 purple -> berserk amber/crimson)
    Color3.LerpToRef(basePurple, berserkRed, roarIntensity * 0.65, wirePurple.emissiveColor);
    Color3.LerpToRef(baseEye, berserkRed, roarIntensity, eyeMat.emissiveColor);
    roarLight.intensity = roarIntensity * 4.5;

    // AT-Field octagonal surge
    const ringScale = 1 + roarIntensity * 0.48 + Math.sin(sec * 2.2) * 0.03;
    atFieldRoot.scaling.set(ringScale, ringScale, 1);
    atRingMat.alpha = 0.24 + roarIntensity * 0.62;
    if (!reducedMotion) {
      atRingOuter.rotation.y = sec * (0.2 + roarIntensity * 1.1);
      atRingInner.rotation.y = -sec * (0.3 + roarIntensity * 1.5);
    }

    if (options.onTelemetry && now - lastTelemetryAt > 100) {
      lastTelemetryAt = now;
      const state: Unit01State = isRoaring ? "ROARING" : hasPointer ? "TRACKING" : "STANDBY";
      const syncRatio = isRoaring ? 99.8 + roarIntensity * 300.2 : 98.4 + Math.sin(sec * 1.3) * 1.1;
      options.onTelemetry({
        state,
        syncRatio: Number(syncRatio.toFixed(1)),
        yawDeg: Math.round((rig.headPivot.rotation.y * 180) / Math.PI),
        pitchDeg: Math.round((rig.headPivot.rotation.x * 180) / Math.PI),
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
