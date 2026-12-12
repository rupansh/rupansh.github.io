import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Engine } from "@babylonjs/core/Engines/engine";
import { WebGPUEngine } from "@babylonjs/core/Engines/webgpuEngine";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Scene } from "@babylonjs/core/scene";

export interface Unit01StageHandle {
  backend: "webgpu" | "webgl";
  dispose: () => void;
}

/**
 * Lazy-loaded Babylon.js stage (WebGPU preferred, WebGL2 fallback).
 * Placeholder geometric Unit-01 inspired bust that roars (jaw opens) on load;
 * will be iteratively replaced with full sculpted retro mecha + shaders.
 */
export async function mountUnit01Stage(canvas: HTMLCanvasElement): Promise<Unit01StageHandle> {
  let engine: Engine | WebGPUEngine;
  let backend: "webgpu" | "webgl" = "webgl";

  const canUseWebGPU = await WebGPUEngine.IsSupportedAsync;
  if (canUseWebGPU) {
    const gpuEngine = new WebGPUEngine(canvas, { antialias: true });
    await gpuEngine.initAsync();
    engine = gpuEngine;
    backend = "webgpu";
  } else {
    engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true });
  }

  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.02, 0.02, 0.03, 1);

  const camera = new ArcRotateCamera(
    "unit01-cam",
    -Math.PI / 2,
    Math.PI / 2.25,
    6.5,
    new Vector3(0, 0.4, 0),
    scene,
  );
  camera.attachControl(canvas, false);
  camera.lowerRadiusLimit = 4.5;
  camera.upperRadiusLimit = 9.5;

  const keyLight = new HemisphericLight("key", new Vector3(0.4, 1, -0.5), scene);
  keyLight.intensity = 1.1;

  const armorMat = new StandardMaterial("eva-purple", scene);
  armorMat.diffuseColor = Color3.FromHexString("#4e1db8");
  armorMat.emissiveColor = Color3.FromHexString("#1b0945");

  const neonMat = new StandardMaterial("eva-green", scene);
  neonMat.diffuseColor = Color3.FromHexString("#39ff14");
  neonMat.emissiveColor = Color3.FromHexString("#1fe000");

  const visorMat = new StandardMaterial("eva-amber", scene);
  visorMat.diffuseColor = Color3.FromHexString("#ff6a00");
  visorMat.emissiveColor = Color3.FromHexString("#ff4800");

  // Stylized low-poly mecha head placeholder (cranium, horn, eyes, articulated jaw)
  const cranium = MeshBuilder.CreateBox("cranium", { width: 1.4, height: 1.1, depth: 1.8 }, scene);
  cranium.position.y = 0.7;
  cranium.material = armorMat;

  const horn = MeshBuilder.CreateCylinder(
    "horn",
    { diameterTop: 0.04, diameterBottom: 0.28, height: 1.5, tessellation: 4 },
    scene,
  );
  horn.position.set(0, 1.55, -0.45);
  horn.rotation.x = -0.35;
  horn.material = armorMat;

  const jaw = MeshBuilder.CreateBox("jaw", { width: 1.15, height: 0.55, depth: 1.55 }, scene);
  jaw.position.set(0, -0.1, -0.05);
  jaw.material = neonMat;

  const leftEye = MeshBuilder.CreateBox("eye-l", { width: 0.34, height: 0.14, depth: 0.1 }, scene);
  leftEye.position.set(-0.36, 0.62, -0.92);
  leftEye.rotation.z = -0.22;
  leftEye.material = visorMat;

  const rightEye = MeshBuilder.CreateBox("eye-r", { width: 0.34, height: 0.14, depth: 0.1 }, scene);
  rightEye.position.set(0.36, 0.62, -0.92);
  rightEye.rotation.z = 0.22;
  rightEye.material = visorMat;

  // Entrance roar animation: jaw opens wide on load then settles into idle breathing.
  const startTime = performance.now();
  scene.registerBeforeRender(() => {
    const t = (performance.now() - startTime) / 1000;
    const roarPhase = Math.max(0, 1 - t / 1.8);
    const roarOpen = Math.sin(roarPhase * Math.PI) * 0.65;
    jaw.rotation.x = roarOpen + Math.sin(t * 1.6) * 0.04;
    jaw.position.y = -0.1 - roarOpen * 0.35;

    const bob = Math.sin(t * 1.2) * 0.06;
    cranium.position.y = 0.7 + bob;
    horn.position.y = 1.55 + bob;
    leftEye.position.y = 0.62 + bob;
    rightEye.position.y = 0.62 + bob;
  });

  const onResize = () => engine.resize();
  window.addEventListener("resize", onResize);
  engine.runRenderLoop(() => {
    scene.render();
  });

  return {
    backend,
    dispose: () => {
      window.removeEventListener("resize", onResize);
      scene.dispose();
      engine.dispose();
    },
  };
}
