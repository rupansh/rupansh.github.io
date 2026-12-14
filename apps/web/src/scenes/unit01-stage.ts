import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Constants } from "@babylonjs/core/Engines/constants";
import { Engine } from "@babylonjs/core/Engines/engine";
import { WebGPUEngine } from "@babylonjs/core/Engines/webgpuEngine";
import { GlowLayer } from "@babylonjs/core/Layers/glowLayer";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateLineSystem } from "@babylonjs/core/Meshes/Builders/linesBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import "@babylonjs/loaders/glTF/2.0/glTFLoader";
import "@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_unlit";
import "@babylonjs/loaders/glTF/2.0/Extensions/KHR_mesh_quantization";
import defaultUnit01ModelUrl from "../assets/models/unit01.glb?url";

export type Unit01State = "BERSERK" | "TRACKING" | "STANDBY";
export type Unit01ModelSource = "glb" | "proxy";

export interface Unit01Telemetry {
  state: Unit01State;
  syncRatio: number;
  yawDeg: number;
  pitchDeg: number;
}

export interface Unit01StageOptions {
  /** URL to the processed Unit-01 .glb model. Defaults to the Vite-bundled hashed asset. */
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

interface UnitRig {
  trackPivot: TransformNode;
  head?: TransformNode;
  jawPivot: TransformNode | null;
  animGroup: AnimationGroup | null;
  modelSource: Unit01ModelSource;
}

const PROFILE_YAW = -1.03;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

async function loadRig(scene: Scene, parent: TransformNode, url: string): Promise<UnitRig> {
  const trackPivot = new TransformNode("bust", scene);
  trackPivot.parent = parent;
  try {
    const result = await SceneLoader.ImportMeshAsync("", "", url, scene, undefined, ".glb");
    const root = result.meshes[0];
    if (!root) throw new Error("Missing Unit-01 model");
    root.parent = trackPivot;
    root.scaling.setAll(4);
    root.position.set(0, -2.23, -1.25);
    for (const mesh of result.meshes) {
      mesh.isPickable = false;
      if (mesh.skeleton) mesh.alwaysSelectAsActiveMesh = true;
      // Keep the same shader when the neck corrections cross zero weight.
      const targets = mesh.morphTargetManager;
      if (targets) targets.numMaxInfluencers = targets.numTargets;
      // The GLB samples a four-band paint ramp using baked key light and occlusion.
      // Offset the fill slightly so the authored ink contours pass the depth test.
      if (mesh.material && mesh.material.name !== "ink") mesh.material.zOffsetUnits = 1;
    }
    const animGroup = result.animationGroups[0] ?? null;
    animGroup?.stop();
    const head = result.transformNodes.find((node) => node.name === "head");
    return { trackPivot, head, jawPivot: null, animGroup, modelSource: "glb" };
  } catch (error) {
    console.warn("Unit-01 unavailable, showing proxy", error);
  }

  const wire = new StandardMaterial("proxy", scene);
  wire.disableLighting = true;
  wire.wireframe = true;
  wire.emissiveColor = Color3.FromHexString("#9765de");
  const addPart = (
    name: string,
    mount: TransformNode,
    width: number,
    height: number,
    depth: number,
  ) => {
    const part = CreateBox(name, { width, height, depth }, scene);
    part.parent = mount;
    part.material = wire;
    return part;
  };
  addPart("cranium", trackPivot, 1.4, 1, 1.9).position.y = 0.4;
  const horn = CreateCylinder(
    "horn",
    { diameterTop: 0.04, diameterBottom: 0.34, height: 1.85, tessellation: 4 },
    scene,
  );
  horn.position.set(0, 1.25, 0.98);
  horn.rotation.x = 0.55;
  horn.material = wire;
  horn.parent = trackPivot;
  const jawPivot = new TransformNode("mandible", scene);
  jawPivot.parent = trackPivot;
  addPart("jaw", jawPivot, 1, 0.36, 1.4).position.set(0, -0.32, 0.52);
  return { trackPivot, jawPivot, animGroup: null, modelSource: "proxy" };
}

export async function mountUnit01Stage(
  canvas: HTMLCanvasElement,
  options: Unit01StageOptions = {},
): Promise<Unit01StageHandle> {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const modelUrl = options.modelUrl ?? defaultUnit01ModelUrl;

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
  engine.maxFPS = 30;
  let resolution = 1;
  const resizeBuffer = () => {
    // Bound raster and MSAA cost even on a 4K or high-DPI desktop.
    const area = Math.max(1, canvas.clientWidth * canvas.clientHeight);
    const density = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(1_850_000 / area));
    const scale = 1 / (density * resolution);
    if (scale === engine.getHardwareScalingLevel()) engine.resize();
    else engine.setHardwareScalingLevel(scale);
  };
  resizeBuffer();
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = new Color4(0, 0, 0, 0);
  scene.skipPointerMovePicking = true;
  const getAspect = () => canvas.clientWidth / Math.max(canvas.clientHeight, 1);
  const getResponsiveRadius = () => 17.65 * Math.max(1, 1.25 / getAspect());
  const getResponsiveTarget = () => new Vector3(canvas.clientWidth > 920 ? -0.19 : 0.26, 0, 0);
  const defaultAlpha = Math.PI / 2;
  const defaultBeta = Math.PI / 2 + 0.116;
  const camera = new ArcRotateCamera(
    "unit01-cam",
    defaultAlpha,
    defaultBeta,
    getResponsiveRadius(),
    getResponsiveTarget(),
    scene,
  );
  camera.attachControl(canvas, true);
  camera.fov = 0.246;
  camera.minZ = 1.5;
  camera.maxZ = 85;
  camera.lowerRadiusLimit = 9;
  camera.upperRadiusLimit = 48;
  camera.lowerBetaLimit = 0.7;
  camera.upperBetaLimit = Math.PI / 1.65;
  camera.wheelDeltaPercentage = 0.012;
  camera.panningSensibility = 0;
  // Retro vector hangar grid
  const gridLines: Vector3[][] = [];
  const gridExtent = 14;
  const floorY = -2.8;
  for (let i = -gridExtent; i <= gridExtent; i += 1.4) {
    gridLines.push([new Vector3(i, floorY, -10), new Vector3(i, floorY, 12)]);
    gridLines.push([new Vector3(-gridExtent, floorY, i), new Vector3(gridExtent, floorY, i)]);
  }
  const floorGrid = CreateLineSystem("hangar-grid", { lines: gridLines }, scene);
  floorGrid.color = Color3.FromHexString("#53bca2");
  floorGrid.alpha = 0.25;

  const evaRoot = new TransformNode("eva-root", scene);
  const rig = await loadRig(scene, evaRoot, modelUrl);
  // Adjacent palette rows hold the same four light bands in idle and berserk colors.
  // One bilinear sample blends them, with no additional material pass.
  const palettes = new Set<Texture>();
  for (const material of scene.materials) {
    if (
      material instanceof PBRMaterial &&
      material.albedoTexture instanceof Texture &&
      ["armor", "optic", "phosphor"].includes(material.name)
    ) {
      palettes.add(material.albedoTexture);
    }
  }
  const eyeGlow = new Color4();
  const armorGlow = new Color4();
  const caps = engine.getCaps();
  const glow = new GlowLayer("unit01-glow", scene, {
    mainTextureFixedSize: 384,
    mainTextureType:
      caps.textureHalfFloatRender && caps.textureHalfFloatLinearFiltering
        ? Constants.TEXTURETYPE_HALF_FLOAT
        : Constants.TEXTURETYPE_UNSIGNED_BYTE,
    blurKernelSize: 20,
  });
  // Solid paint masks any luminous surfaces hidden by the armor.
  for (const mesh of scene.meshes) {
    if (mesh instanceof Mesh && (mesh.material?.name === "ink" || mesh === floorGrid))
      glow.addExcludedMesh(mesh);
  }
  glow.customEmissiveColorSelector = (_mesh, _subMesh, material, color) => {
    switch (material?.name) {
      case "optic":
        color.copyFrom(eyeGlow);
        break;
      case "phosphor":
        color.copyFrom(armorGlow);
        break;
      default:
        color.set(0, 0, 0, 1);
    }
  };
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

  // Wait for the shaders so compilation doesn't eat the clench at the start.
  await scene.whenReadyAsync();
  let roarStartMs = reducedMotion ? -ROAR_DURATION_MS : performance.now();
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
    if (reducedMotion || now < nextRoarAllowedAt) {
      return;
    }
    roarStartMs = now;
    nextRoarAllowedAt = now + ROAR_DURATION_MS + randomCooldownMs();
    isInitialEntrance = false;
    startRoarClip();
    requestRender();
  };

  const resetCamera = () => {
    camera.inertialAlphaOffset = camera.inertialBetaOffset = camera.inertialRadiusOffset = 0;
    camera.alpha = defaultAlpha;
    camera.beta = defaultBeta;
    camera.radius = getResponsiveRadius();
    camera.target = getResponsiveTarget();
    hasPointer = false;
    requestRender();
  };

  let pointerX = 0;
  let pointerY = 0;
  let hasPointer = false;
  let smoothYaw = 0;
  let smoothPitch = 0;
  let downX = 0;
  let downY = 0;
  let onDemand = reducedMotion;

  const onPointerMove = (e: PointerEvent) => {
    if (reducedMotion) {
      if (e.buttons) requestRender();
      return;
    }
    pointerX = clamp((e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1, -1, 1);
    pointerY = clamp((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1, -1, 1);
    hasPointer = true;
    if (onDemand) requestRender();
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

  let autoRadius = camera.radius;
  const onResize = () => {
    resizeBuffer();
    requestRender();
    camera.target = getResponsiveTarget();
    // Follow the new aspect unless the visitor has zoomed by hand.
    const nextRadius = getResponsiveRadius();
    if (Math.abs(camera.radius - autoRadius) < 0.05) camera.radius = nextRadius;
    autoRadius = nextRadius;
  };
  const resizeObserver = new ResizeObserver(onResize);
  resizeObserver.observe(canvas);

  let lastTelemetryAt = 0;
  let smoothRoarIntensity = 0;
  let lastFrameMs = performance.now();

  scene.registerBeforeRender(() => {
    const now = performance.now();
    const dt = Math.min((now - lastFrameMs) / 1000, 0.1);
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
    // The rig supplies the head thrust, throat corrections and breathing.
    const entrance = isInitialEntrance ? Math.max(0, 1 - roarProgress / 0.16) : 0;
    evaRoot.position.z = -Math.pow(entrance, 3) * 3.2;
    const follow = 1 - Math.exp(-dt * 6);
    smoothYaw += ((hasPointer && !reducedMotion ? pointerX * 0.13 : 0) - smoothYaw) * follow;
    smoothPitch += ((hasPointer && !reducedMotion ? pointerY * 0.06 : 0) - smoothPitch) * follow;
    rig.trackPivot.rotation.y = PROFILE_YAW + smoothYaw;
    rig.trackPivot.rotation.x = smoothPitch;
    if (rig.jawPivot) rig.jawPivot.rotation.x = roarIntensity * 0.72;
    const heat = roarIntensity * roarIntensity * (3 - 2 * roarIntensity);
    for (const palette of palettes) palette.vOffset = heat / 64;
    eyeGlow.set(2.6 + 1.6 * heat, 1.9 - 1.78 * heat, 0.51 - 0.48 * heat, 1);
    armorGlow.set(0.055 + 0.55 * heat, 0.42 - 0.408 * heat, 0.06 - 0.043 * heat, 1);
    glow.intensity = 0.55 + 0.45 * heat;
    // Follow the head pitch just enough to keep the horn clear of the upper rail.
    const pitch = -(rig.head?.rotationQuaternion?.x ?? 0);
    camera.target.y = clamp((pitch - 0.05) * 3.45, 0, 0.68);

    if (options.onTelemetry && now - lastTelemetryAt > 100) {
      lastTelemetryAt = now;
      const state: Unit01State = isRoaring ? "BERSERK" : hasPointer ? "TRACKING" : "STANDBY";
      const syncRatio = isRoaring ? 99.8 + roarIntensity * 300.2 : 98.4 + Math.sin(sec * 1.3) * 1.1;
      options.onTelemetry({
        state,
        syncRatio: Number(syncRatio.toFixed(1)),
        yawDeg: Math.round((smoothYaw * 180) / Math.PI),
        pitchDeg: Math.round((smoothPitch * 180) / Math.PI),
      });
    }
  });

  let visible = true;
  let activeUntil = 0;
  let slowFrames = 0;
  const renderFrame = () => {
    const now = performance.now();
    const orbiting = now < activeUntil;
    const active = orbiting || now - roarStartMs < ROAR_DURATION_MS;
    engine.maxFPS = active ? 60 : 30;
    // The idle breathing motion moves less than one glow texel between updates.
    const refresh = active || onDemand || smoothRoarIntensity > 0.004 ? 1 : 3;
    if (glow.mainTexture.refreshRate !== refresh) glow.mainTexture.refreshRate = refresh;
    const elapsed = now - lastFrameMs;
    if (elapsed > 48 && elapsed < 500) slowFrames++;
    else slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames >= 18 && !onDemand) {
      // Stop redrawing a resting bust if the GPU still struggles at half the pixel count.
      if (resolution <= 0.7) onDemand = true;
      else {
        resolution = Math.max(0.7, resolution * 0.83);
        resizeBuffer();
      }
      slowFrames = 0;
    }
    scene.render();
    if (onDemand && !active && smoothRoarIntensity < 0.004) engine.stopRenderLoop(renderFrame);
  };
  function requestRender() {
    activeUntil = performance.now() + (reducedMotion ? 350 : 650);
    if (visible && !document.hidden) engine.runRenderLoop(renderFrame);
    else engine.stopRenderLoop(renderFrame);
  }
  camera.onViewMatrixChangedObservable.add(requestRender);
  engine.onContextRestoredObservable.add(requestRender);
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    requestRender();
  });
  viewport.observe(canvas);
  document.addEventListener("visibilitychange", requestRender);
  canvas.addEventListener("wheel", requestRender, { passive: true });
  canvas.addEventListener("pointerdown", requestRender);
  canvas.addEventListener("keydown", requestRender);
  requestRender();

  return {
    backend,
    modelSource: rig.modelSource,
    triggerRoar,
    resetCamera,
    dispose: () => {
      engine.stopRenderLoop(renderFrame);
      viewport.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", requestRender);
      canvas.removeEventListener("wheel", requestRender);
      canvas.removeEventListener("pointerdown", requestRender);
      canvas.removeEventListener("keydown", requestRender);
      window.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onCanvasDown);
      canvas.removeEventListener("pointerup", onCanvasUp);
      scene.dispose();
      engine.dispose();
    },
  };
}
