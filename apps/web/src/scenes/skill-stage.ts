import { Application, Graphics } from "pixi.js";
import { ECOSYSTEM_SCENE_DRAWERS } from "./ecosystem-scenes.ts";
import { LANGUAGE_SCENE_DRAWERS, type SceneFrameCtx } from "./language-scenes.ts";

export interface SkillStageHandle {
  setActiveSkill: (sceneId: string | undefined) => void;
  dispose: () => void;
}

const SCENE_ACCENTS: Record<string, number> = {
  "python-slither": 0x3776ab,
  "kotlin-munch": 0x7f52ff,
  "cpp-factory": 0xff6a00,
  "rust-supercar": 0xb7410e,
  "nim-crown": 0xf3d400,
  "jsts-glyph": 0x3178c6,
  "zig-bolt": 0xf7a41d,
  "go-gopher": 0x00add8,
  "docker-containers": 0x2496ed,
  "linux-tux": 0xff9e00,
  "linux-tux-builder": 0xffd000,
  "matlab-membrane": 0xe84810,
  "nixos-snowflake": 0x7ebae4,
  "solana-pulse": 0x00ffa3,
  "aosp-cogs": 0x3ddc84,
  "ai-pytorch": 0xee4c2c,
  "ai-tensorflow": 0xff6f00,
  "ai-sklearn": 0x3499cd,
  "ai-diffusers": 0xffd21e,
  "cat-cicd": 0x39ff14,
  "cat-databases": 0xffbe2e,
  "cat-blockchain": 0x7834ff,
  "cat-webdev": 0x24e5ff,
  "cat-android": 0x3ddc84,
  "cat-ai": 0xff6a00,
  "cat-misc": 0xff3b5c,
};

function drawCrtGrid(g: Graphics, w: number, h: number, accent: number): void {
  const step = 28;
  for (let x = step; x < w; x += step) {
    g.moveTo(x, 0).lineTo(x, h).stroke({ width: 1, color: accent, alpha: 0.08 });
  }
  for (let y = step; y < h; y += step) {
    g.moveTo(0, y).lineTo(w, y).stroke({ width: 1, color: accent, alpha: 0.08 });
  }

  // Calibration crosshairs & tick marks along edges
  const cx = w * 0.5;
  const cy = h * 0.5;
  g.moveTo(0, cy).lineTo(w, cy).stroke({ width: 1, color: 0xff6a00, alpha: 0.14 });
  g.moveTo(cx, 0).lineTo(cx, h).stroke({ width: 1, color: 0xff6a00, alpha: 0.14 });

  // Optical corner framing brackets
  const m = 10;
  const b = 14;
  g.moveTo(m, m + b)
    .lineTo(m, m)
    .lineTo(m + b, m)
    .moveTo(w - m - b, m)
    .lineTo(w - m, m)
    .lineTo(w - m, m + b)
    .moveTo(m, h - m - b)
    .lineTo(m, h - m)
    .lineTo(m + b, h - m)
    .moveTo(w - m - b, h - m)
    .lineTo(w - m, h - m)
    .lineTo(w - m, h - m - b)
    .stroke({ width: 1.5, color: 0xff6a00, alpha: 0.55 });
}

function drawCicdSchematic({ g, w, h, t }: SceneFrameCtx): void {
  const cy = h * 0.52;
  const stages = 4;
  const span = Math.min(w * 0.76, 460);
  const startX = (w - span) * 0.5;
  const gap = span / (stages - 1);

  g.moveTo(startX, cy)
    .lineTo(startX + span, cy)
    .stroke({ width: 2, color: 0x39ff14, alpha: 0.45 });

  // Flowing pipeline packets
  for (let p = 0; p < 3; p++) {
    const frac = (((t * 0.42 + p / 3) % 1) + 1) % 1;
    const px = startX + frac * span;
    g.rect(px - 6, cy - 6, 12, 12)
      .fill({ color: 0x39ff14, alpha: 0.92 })
      .stroke({ width: 1, color: 0xffffff, alpha: 0.8 });
  }

  for (let i = 0; i < stages; i++) {
    const sx = startX + i * gap;
    const active = Math.floor(t * 2.2) % stages === i;
    g.rect(sx - 20, cy - 20, 40, 40)
      .fill({ color: active ? 0x152b16 : 0x0d0d14, alpha: 0.96 })
      .stroke({ width: 2, color: active ? 0x39ff14 : 0xff6a00, alpha: 0.95 });
    g.circle(sx, cy, 5).fill({ color: active ? 0x39ff14 : 0xffbe2e, alpha: 1 });
  }
}

function drawDatabaseSchematic({ g, w, h, t }: SceneFrameCtx): void {
  const cx = w * 0.5;
  const cy = h * 0.52;
  const rx = 68;
  const ry = 18;
  const platters = 4;

  for (let i = platters - 1; i >= 0; i--) {
    const py = cy + 34 - i * 22;
    const scanGlow = Math.floor(t * 4) % platters === i;
    g.ellipse(cx, py, rx, ry)
      .fill({ color: 0x13111c, alpha: 0.95 })
      .stroke({ width: 1.8, color: scanGlow ? 0x39ff14 : 0xffbe2e, alpha: 0.9 });

    // Rotating platter sector sweep
    const a = t * 3.2 + i * 1.1;
    g.moveTo(cx, py)
      .lineTo(cx + Math.cos(a) * (rx * 0.85), py + Math.sin(a) * (ry * 0.85))
      .stroke({ width: 1.8, color: scanGlow ? 0x39ff14 : 0xff6a00, alpha: 0.9 });
  }

  // Read/write actuator arm sweeping across platters
  const armSweep = Math.sin(t * 4.5) * 18;
  g.moveTo(cx + rx + 42, cy - 28)
    .lineTo(cx + 12 + armSweep, cy - 10)
    .stroke({ width: 2.4, color: 0xff6a00, alpha: 0.95 });
  g.circle(cx + rx + 42, cy - 28, 7).fill({ color: 0xffbe2e, alpha: 1 });
}

function drawBlockchainSchematic({ g, w, h, t }: SceneFrameCtx): void {
  const cy = h * 0.52;
  const blockCount = 5;
  const spacing = Math.min(w * 0.17, 102);
  const offset = (((t * 42) % spacing) + spacing) % spacing;

  for (let i = -1; i <= blockCount; i++) {
    const bx = w * 0.1 + i * spacing - offset;
    const by = cy + Math.sin(i * 1.4 + t * 1.8) * 14;
    const nextBx = w * 0.1 + (i + 1) * spacing - offset;
    const nextBy = cy + Math.sin((i + 1) * 1.4 + t * 1.8) * 14;

    // Cryptographic hash link chain
    g.moveTo(bx + 22, by)
      .lineTo(nextBx - 22, nextBy)
      .stroke({ width: 1.8, color: 0x39ff14, alpha: 0.65 });

    // Wireframe isometric hex block
    const r = 24;
    const pts: number[] = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
      pts.push(bx + Math.cos(a) * r, by + Math.sin(a) * r);
    }
    g.poly(pts)
      .fill({ color: 0x160f29, alpha: 0.95 })
      .stroke({ width: 1.8, color: 0x7834ff, alpha: 0.95 });
    g.circle(bx, by, 4.5).fill({ color: 0xffbe2e, alpha: 0.95 });
  }
}

function drawWebDevSchematic({ g, w, h, t }: SceneFrameCtx): void {
  const cy = h * 0.52;
  const leftX = w * 0.22;
  const rightX = w * 0.78;

  // Dual client-server rack terminals
  for (const nx of [leftX, rightX]) {
    g.rect(nx - 34, cy - 40, 68, 80)
      .fill({ color: 0x0d121a, alpha: 0.95 })
      .stroke({ width: 1.8, color: 0x24e5ff, alpha: 0.9 });
    for (let r = 0; r < 4; r++) {
      g.rect(nx - 24, cy - 28 + r * 16, 48, 8).fill({
        color: r === Math.floor(t * 5) % 4 ? 0x39ff14 : 0x1b2d3d,
        alpha: 0.95,
      });
    }
  }

  // Bidirectional RPC / WebSocket wave pulses
  for (let lane = -1; lane <= 1; lane++) {
    const ly = cy + lane * 20;
    g.moveTo(leftX + 34, ly)
      .lineTo(rightX - 34, ly)
      .stroke({ width: 1.2, color: 0x24e5ff, alpha: 0.35 });
    const dir = lane === 0 ? -1 : 1;
    const frac = (((t * 0.9 + (lane + 1) * 0.3) % 1) + 1) % 1;
    const px =
      dir > 0
        ? leftX + 34 + frac * (rightX - leftX - 68)
        : rightX - 34 - frac * (rightX - leftX - 68);
    g.rect(px - 7, ly - 3, 14, 6).fill({
      color: dir > 0 ? 0x39ff14 : 0xff6a00,
      alpha: 0.95,
    });
  }
}

function drawAndroidKernelSchematic({ g, w, h, t }: SceneFrameCtx): void {
  const cx = w * 0.5;
  const cy = h * 0.52;
  // Concentric CPU protection rings (RING 0 KERNEL -> RING 3 USERSPACE)
  const radii = [22, 44, 66, 86];
  for (let i = 0; i < radii.length; i++) {
    const r = radii[i]!;
    g.circle(cx, cy, r).stroke({
      width: i === 0 ? 2.4 : 1.4,
      color: i === 0 ? 0xff1e27 : i === 1 ? 0xff6a00 : 0x3ddc84,
      alpha: 0.78 - i * 0.12,
    });
    const a = t * (2.2 - i * 0.45) * (i % 2 === 0 ? 1 : -1);
    g.circle(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 4).fill({
      color: i === 0 ? 0xffbe2e : 0x39ff14,
      alpha: 1,
    });
  }
  g.circle(cx, cy, 8).fill({ color: 0xff1e27, alpha: 0.95 });
}

function drawAiNeuralSchematic({ g, w, h, t }: SceneFrameCtx): void {
  const layers = [3, 5, 4, 2];
  const spanX = Math.min(w * 0.7, 390);
  const startX = (w - spanX) * 0.5;
  const nodes: Array<Array<{ x: number; y: number }>> = [];

  for (let l = 0; l < layers.length; l++) {
    const count = layers[l]!;
    const lx = startX + (l / (layers.length - 1)) * spanX;
    const col: Array<{ x: number; y: number }> = [];
    const spanY = Math.min(h * 0.72, 160);
    for (let n = 0; n < count; n++) {
      const ly = count === 1 ? h * 0.52 : h * 0.52 - spanY * 0.5 + (n / (count - 1)) * spanY;
      col.push({ x: lx, y: ly });
    }
    nodes.push(col);
  }

  // Synapses pulsing forward through the network
  for (let l = 0; l < nodes.length - 1; l++) {
    const cur = nodes[l]!;
    const nxt = nodes[l + 1]!;
    const wave = Math.sin(t * 4.5 - l * 1.4);
    for (const a of cur) {
      for (const b of nxt) {
        g.moveTo(a.x, a.y)
          .lineTo(b.x, b.y)
          .stroke({
            width: wave > 0.35 ? 1.5 : 0.9,
            color: wave > 0.35 ? 0xff6a00 : 0x7834ff,
            alpha: wave > 0.35 ? 0.65 : 0.25,
          });
      }
    }
  }

  for (let l = 0; l < nodes.length; l++) {
    const active = Math.sin(t * 4.5 - l * 1.4) > 0.2;
    for (const p of nodes[l]!) {
      g.circle(p.x, p.y, 7)
        .fill({ color: active ? 0xffbe2e : 0x161224, alpha: 1 })
        .stroke({ width: 1.6, color: active ? 0x39ff14 : 0xff6a00, alpha: 0.95 });
    }
  }
}

function drawMiscGpuWarpSchematic({ g, w, h, t }: SceneFrameCtx): void {
  // Parallel CUDA / WebGPU SIMD thread-warp tile matrix firing in diagonal waves
  const cols = 10;
  const rows = 4;
  const cellW = Math.min((w * 0.76) / cols, 38);
  const cellH = Math.min((h * 0.64) / rows, 30);
  const startX = (w - cols * cellW) * 0.5;
  const startY = (h - rows * cellH) * 0.5 + 4;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wave = Math.sin(t * 5.2 - c * 0.55 - r * 0.75);
      const hot = wave > 0.45;
      const x = startX + c * cellW + 2;
      const y = startY + r * cellH + 2;
      g.rect(x, y, cellW - 4, cellH - 4)
        .fill({
          color: hot ? 0x39ff14 : wave > -0.1 ? 0x7834ff : 0x13111c,
          alpha: hot ? 0.85 : 0.75,
        })
        .stroke({ width: 1, color: 0xff6a00, alpha: 0.5 });
    }
  }
}

const SUBSYSTEM_SCENE_DRAWERS: Record<string, (ctx: SceneFrameCtx) => void> = {
  "cat-cicd": drawCicdSchematic,
  "cat-databases": drawDatabaseSchematic,
  "cat-blockchain": drawBlockchainSchematic,
  "cat-webdev": drawWebDevSchematic,
  "cat-android": drawAndroidKernelSchematic,
  "cat-ai": drawAiNeuralSchematic,
  "cat-misc": drawMiscGpuWarpSchematic,
};

/**
 * Lazy-loaded PixiJS v8 2D stage for per-language animations & subsystem schematics.
 * Imported dynamically only by `/skills/` so other pages pay zero PixiJS bundle bytes.
 */
export async function mountSkillStage(container: HTMLElement): Promise<SkillStageHandle> {
  const app = new Application();
  await app.init({
    resizeTo: container,
    backgroundAlpha: 0,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
  });

  container.innerHTML = "";
  container.appendChild(app.canvas);

  const layer = new Graphics();
  app.stage.addChild(layer);

  let activeId = "python-slither";
  let elapsed = 0;
  let switchFlash = 0;

  const renderScene = (dt: number) => {
    elapsed += dt;
    if (switchFlash > 0) {
      switchFlash = Math.max(0, switchFlash - dt * 5.5);
    }

    const w = app.screen.width;
    const h = app.screen.height;
    if (w < 10 || h < 10) return;

    const accent = SCENE_ACCENTS[activeId] ?? 0x39ff14;

    layer.clear();
    drawCrtGrid(layer, w, h, accent);

    const drawer =
      LANGUAGE_SCENE_DRAWERS[activeId] ??
      ECOSYSTEM_SCENE_DRAWERS[activeId] ??
      SUBSYSTEM_SCENE_DRAWERS[activeId] ??
      LANGUAGE_SCENE_DRAWERS["python-slither"]!;

    drawer({ g: layer, w, h, t: elapsed, dt });

    // Brief CRT channel-switch horizontal scan flash when toggling skills
    if (switchFlash > 0.02) {
      const barY = h * (1 - switchFlash);
      layer.rect(0, barY - 6, w, 12).fill({ color: 0xffffff, alpha: switchFlash * 0.22 });
      layer
        .moveTo(0, barY)
        .lineTo(w, barY)
        .stroke({
          width: 2,
          color: 0x39ff14,
          alpha: switchFlash * 0.85,
        });
    }
  };

  app.resize();
  renderScene(0);
  app.render();

  // Reduced motion: one still frame per skill instead of a running scene.
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still) {
    app.ticker.stop();
  } else {
    app.ticker.add((ticker) => {
      const dt = Math.min(ticker.deltaMS / 1000, 0.05);
      renderScene(dt);
    });
  }

  return {
    setActiveSkill: (sceneId) => {
      const next = sceneId ?? "python-slither";
      if (next !== activeId) {
        activeId = next;
        switchFlash = still ? 0 : 1;
        renderScene(0);
        app.render();
      }
    },
    dispose: () => {
      app.destroy(true);
    },
  };
}
