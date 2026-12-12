import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Engine } from "@babylonjs/core/Engines/engine";
import { WebGPUEngine } from "@babylonjs/core/Engines/webgpuEngine";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import { Material } from "@babylonjs/core/Materials/material";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { MorphTarget } from "@babylonjs/core/Morph/morphTarget";
import { Scene } from "@babylonjs/core/scene";
import "@babylonjs/loaders/glTF/2.0/glTFLoader";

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
  roarMorphTargets: MorphTarget[];
  animGroup: AnimationGroup | null;
  modelSource: Unit01ModelSource;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function makeLineMat(scene: Scene, name: string, colorHex: string): StandardMaterial {
  const mat = new StandardMaterial(name, scene);
  mat.fillMode = Material.LineListDrawMode;
  mat.disableLighting = true;
  mat.emissiveColor = Color3.FromHexString(colorHex);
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

async function tryLoadExternalGlb(
  scene: Scene,
  parentRoot: TransformNode,
  modelUrl: string,
  mats: {
    hullBody: StandardMaterial;
    hullHead: StandardMaterial;
    glowCore: StandardMaterial;
    lineBody: StandardMaterial;
    lineHead: StandardMaterial;
    lineGlow: StandardMaterial;
    wireBody: StandardMaterial;
    wireHead: StandardMaterial;
    wireGlow: StandardMaterial;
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

    const hasCadEdgeMeshes = result.meshes.some((m) =>
      `${m.name} ${m.material?.name ?? ""}`.toLowerCase().includes("cad_edge"),
    );

    const roarMorphTargets: MorphTarget[] = [];

    for (const mesh of result.meshes) {
      if (mesh.getTotalVertices() === 0) continue;
      const lowerName = `${mesh.name} ${mesh.material?.name ?? ""}`.toLowerCase();

      if (hasCadEdgeMeshes) {
        // Dedicated hidden-line CAD pipeline: opaque dark armor hulls + skinned LINES contour meshes
        if (lowerName.includes("cad_edge")) {
          mesh.isPickable = false;
          if (lowerName.includes("glow")) {
            mesh.material = mats.lineGlow;
          } else if (lowerName.includes("head")) {
            mesh.material = mats.lineHead;
          } else {
            mesh.material = mats.lineBody;
          }
        } else if (lowerName.includes("glow")) {
          mesh.material = mats.glowCore;
        } else {
          mesh.material = lowerName.includes("head") ? mats.hullHead : mats.hullBody;
        }
      } else {
        // Fallback for arbitrary external .glb without pre-extracted CAD edges
        if (lowerName.includes("glow")) {
          stylizeMeshWireframe(mesh, mats.glowCore, mats.wireGlow);
        } else if (lowerName.includes("head")) {
          stylizeMeshWireframe(mesh, mats.hullHead, mats.wireHead);
        } else {
          stylizeMeshWireframe(mesh, mats.hullBody, mats.wireBody);
        }
      }

      if (mesh.morphTargetManager) {
        for (let i = 0; i < mesh.morphTargetManager.numTargets; i++) {
          const target = mesh.morphTargetManager.getTarget(i);
          if (/(roar|mouth|jaw|open)/.test(target.name.toLowerCase())) {
            roarMorphTargets.push(target);
          }
        }
      }
    }

    const animGroup =
      result.animationGroups.find((g) => /(roar|anim|berserk|open)/i.test(g.name)) ??
      result.animationGroups[0] ??
      null;
    animGroup?.stop();

    return {
      trackPivot,
      jawPivot: null, // Driven natively by the 53-joint skeletal animation
      roarMorphTargets,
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
    roarMorphTargets: [],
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

  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.75));

  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.012, 0.012, 0.02, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.032;
  scene.fogColor = Color3.FromHexString("#05040b");

  const getResponsiveTarget = (): Vector3 => {
    const aspect = canvas.clientWidth / Math.max(canvas.clientHeight, 1);
    return aspect > 1.25 ? new Vector3(-0.18, 0.62, 0) : new Vector3(0, 0.35, 0);
  };

  const getResponsiveRadius = (): number => {
    const aspect = canvas.clientWidth / Math.max(canvas.clientHeight, 1);
    return aspect > 1.25 ? 4.55 : 5.85;
  };

  // Heroic 3/4 low-angle close-up profile (snout angled upper-left, 3 eyes + jaw + radiators framed)
  const defaultAlpha = -Math.PI / 2 + 0.62;
  const defaultBeta = Math.PI / 1.9;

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

  // Dramatic NERV hangar faceted lighting (hard contrast so low-poly flat planes pop)
  const hemi = new HemisphericLight("hemi", new Vector3(0, 1, -0.2), scene);
  hemi.intensity = 0.45;
  hemi.diffuse = Color3.FromHexString("#7834ff");
  hemi.groundColor = Color3.FromHexString("#160702");

  const keyLight = new DirectionalLight("key-front", new Vector3(0.45, -0.65, 0.75), scene);
  keyLight.intensity = 1.45;
  keyLight.diffuse = Color3.FromHexString("#d8c2ff");

  const rimGreen = new DirectionalLight("rim-green", new Vector3(-0.9, 0.2, -0.4), scene);
  rimGreen.intensity = 1.15;
  rimGreen.diffuse = Color3.FromHexString("#39ff14");

  const roarLight = new PointLight("roar-light", new Vector3(0, 0.4, -1.6), scene);
  roarLight.diffuse = Color3.FromHexString("#ff4500");
  roarLight.intensity = 0;
  roarLight.range = 10;

  // Hollow Hidden-Line Vector Hologram Materials (unlit void-black occluder + glowing vector lines)
  const hullBody = makeHollowOccluderMat(scene, "eva-hollow-body");
  const hullHead = makeHollowOccluderMat(scene, "eva-hollow-head");
  const glowCore = new StandardMaterial("eva-glow-core", scene);
  glowCore.disableLighting = true;
  glowCore.emissiveColor = Color3.FromHexString("#39ff14");
  glowCore.zOffset = 1.5;

  const lineBody = makeLineMat(scene, "cad-line-body", "#8e4dff");
  const lineHead = makeLineMat(scene, "cad-line-head", "#c496ff");
  const lineGlow = makeLineMat(scene, "cad-line-glow", "#ff8000");

  const wireBody = makeWireMat(scene, "wire-body", "#7d3cff", 0.68);
  const wireHead = makeWireMat(scene, "wire-head", "#a46bff", 0.88);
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
      hullBody,
      hullHead,
      glowCore,
      lineBody,
      lineHead,
      lineGlow,
      wireBody,
      wireHead,
      wireGlow,
    })) ??
    buildWireframeProxy(scene, evaRoot, {
      hullBody,
      wireBody,
      wireGlow,
      glowCore,
    });

  // Skeletal roar & idle playback helpers for the 18s `anim` clip:
  // Start right on the immediate jaw/halo/radiator burst (62%) and run cleanly through
  // natural settle-down (91%) with Babylon animation blending enabled for zero snap into idle!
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

  const onResize = () => {
    engine.resize();
    camera.target = getResponsiveTarget();
  };
  window.addEventListener("resize", onResize);

  let lastTelemetryAt = 0;
  let smoothRoarIntensity = 0;
  let lastFrameMs = performance.now();
  const baseBodyWire = Color3.FromHexString("#8e4dff");
  const baseHeadWire = Color3.FromHexString("#c496ff");
  const baseGlowCore = Color3.FromHexString("#39ff14");
  const berserkCrimson = Color3.FromHexString("#ff2600");
  const berserkAmber = Color3.FromHexString("#ff7300");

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

    // Immediate snappy lunge out of the dark hangar on initial load
    if (isInitialEntrance && roarProgress < 1) {
      const lungeEase = clamp(roarProgress / 0.16, 0, 1);
      const smoothLunge = 1 - Math.pow(1 - lungeEase, 3);
      evaRoot.position.z = (1 - smoothLunge) * 2.4 - roarIntensity * 0.28;
    } else {
      evaRoot.position.z = -roarIntensity * 0.28;
    }

    const breath = reducedMotion ? 0 : Math.sin(sec * 1.6) * 0.05;
    const tremorX =
      isRoaring && !reducedMotion
        ? (Math.sin(sec * 58) * 0.032 + Math.cos(sec * 41) * 0.022) * roarIntensity
        : 0;
    const tremorY = isRoaring && !reducedMotion ? Math.cos(sec * 52) * 0.028 * roarIntensity : 0;

    evaRoot.position.x = tremorX;
    evaRoot.position.y = breath + tremorY;

    // Smooth cursor tracking on the bust pivot (additive to skeletal animation)
    const targetYaw = hasPointer ? -pointerX * 0.34 : Math.sin(sec * 0.45) * 0.14;
    const targetPitch = hasPointer ? -pointerY * 0.14 : 0;
    smoothYaw += (targetYaw - smoothYaw) * 0.07;
    smoothPitch += (targetPitch - smoothPitch) * 0.07;

    rig.trackPivot.rotation.y = smoothYaw * (1 - roarIntensity * 0.55);
    rig.trackPivot.rotation.x = smoothPitch * (1 - roarIntensity * 0.55);

    if (rig.jawPivot) {
      rig.jawPivot.rotation.x = -0.04 - roarIntensity * 0.72;
    }
    for (const target of rig.roarMorphTargets) {
      target.influence = roarIntensity;
    }

    // Unit-01 CAD lines & glow surge from EVA purple/green into fiery berserk crimson-amber during roar
    Color3.LerpToRef(baseBodyWire, berserkCrimson, roarIntensity * 0.6, lineBody.emissiveColor);
    Color3.LerpToRef(baseHeadWire, berserkAmber, roarIntensity * 0.65, lineHead.emissiveColor);
    Color3.LerpToRef(baseBodyWire, berserkCrimson, roarIntensity * 0.55, wireBody.emissiveColor);
    Color3.LerpToRef(baseHeadWire, berserkAmber, roarIntensity * 0.6, wireHead.emissiveColor);
    Color3.LerpToRef(baseGlowCore, berserkCrimson, roarIntensity * 0.85, glowCore.emissiveColor);
    roarLight.intensity = roarIntensity * 4.8;

    const ringScale = 1 + roarIntensity * 0.45 + Math.sin(sec * 2.1) * 0.03;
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
