import type { Graphics } from "pixi.js";
import type { SceneFrameCtx } from "./language-scenes.ts";

/**
 * Helper: pack (r, g, b) in [0..255] into 24-bit hex color.
 */
function rgbHex(r: number, g: number, b: number): number {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return (cr << 16) | (cg << 8) | cb;
}

/**
 * Helper: draw a crisp toothed mechanical gear centered at (cx, cy).
 */
function drawGear(
  g: Graphics,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  teeth: number,
  rot: number,
  fillCol: number,
  strokeCol: number,
): void {
  const pts: number[] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = rot + i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.66;
    const a4 = a0 + step * 0.78;
    pts.push(
      cx + Math.cos(a0) * innerR,
      cy + Math.sin(a0) * innerR,
      cx + Math.cos(a1) * innerR,
      cy + Math.sin(a1) * innerR,
      cx + Math.cos(a2) * outerR,
      cy + Math.sin(a2) * outerR,
      cx + Math.cos(a3) * outerR,
      cy + Math.sin(a3) * outerR,
      cx + Math.cos(a4) * innerR,
      cy + Math.sin(a4) * innerR,
    );
  }
  g.poly(pts)
    .fill({ color: fillCol, alpha: 0.98 })
    .stroke({ width: 1.2, color: strokeCol, alpha: 0.95 });
  g.circle(cx, cy, innerR * 0.42)
    .fill({ color: 0x0b0a12, alpha: 1 })
    .stroke({ width: 1.2, color: strokeCol, alpha: 0.85 });
}

/**
 * 1. DOCKER — Original retro industrial containerization animation: an overhead
 * gantry crane hoisting and isolating sealed namespace/cgroup container pods onto
 * a modular kernel deck (100% original artwork, no Docker trademarked whale/logo).
 */
function drawDockerContainers({ g, w, h, t }: SceneFrameCtx): void {
  const deckY = h * 0.8;
  const railY = h * 0.16;
  const cx = w * 0.5;
  const bayW = Math.min(w * 0.68, 360);
  const left = cx - bayW * 0.5;

  // Overhead gantry rail + vertical support stanchions
  g.moveTo(left - 24, railY)
    .lineTo(left + bayW + 24, railY)
    .stroke({ width: 3, color: 0x3a4661, alpha: 0.95 });
  g.moveTo(left - 24, railY + 5)
    .lineTo(left + bayW + 24, railY + 5)
    .stroke({ width: 1, color: 0x2496ed, alpha: 0.6 });

  for (const sx of [left - 18, left + bayW + 18]) {
    g.moveTo(sx, railY).lineTo(sx, deckY).stroke({ width: 2, color: 0x2a3247, alpha: 0.85 });
  }

  // Host kernel deck floor with isolation bus ticks
  g.rect(left - 24, deckY, bayW + 48, 12)
    .fill({ color: 0x0b101c, alpha: 1 })
    .stroke({ width: 1.5, color: 0x2496ed, alpha: 0.8 });
  for (let x = left - 12; x < left + bayW + 16; x += 20) {
    g.rect(x, deckY + 4, 8, 4).fill({ color: 0x39ff14, alpha: 0.45 });
  }

  // Modular sealed container pods stacked on the host kernel deck
  const podW = 46;
  const podH = 26;
  const gap = 8;
  const slots = 5;
  const gridW = slots * podW + (slots - 1) * gap;
  const startX = cx - gridW * 0.5;

  const drawPod = (x: number, y: number, col: number, active: boolean) => {
    g.rect(x, y, podW, podH)
      .fill({ color: 0x0d1524, alpha: 0.96 })
      .stroke({ width: 1.6, color: col, alpha: 0.95 });
    // Corrugated steel container ribs
    for (let r = 1; r <= 4; r++) {
      const rx = x + (r / 5) * podW;
      g.moveTo(rx, y + 4)
        .lineTo(rx, y + podH - 4)
        .stroke({ width: 1.2, color: col, alpha: 0.4 });
    }
    // Corner status LED
    g.rect(x + 4, y + 4, 4, 4).fill({ color: active ? 0x39ff14 : 0xffbe2e, alpha: 0.95 });
  };

  // Fixed lower/middle isolated container pods
  const podCols = [0x2496ed, 0x38bdf8, 0x2496ed, 0x7834ff, 0x2496ed];
  for (let i = 0; i < slots; i++) {
    drawPod(startX + i * (podW + gap), deckY - podH - 2, podCols[i]!, true);
  }
  drawPod(startX + 1 * (podW + gap), deckY - (podH + 4) * 2, 0x38bdf8, true);
  drawPod(startX + 3 * (podW + gap), deckY - (podH + 4) * 2, 0xff6a00, true);

  // Animated overhead gantry trolley lowering & lifting a live container pod into slot 2!
  const cycle = (t * 0.45) % 1;
  const targetSlotX = startX + 2 * (podW + gap) + podW * 0.5;
  const startSlotX = startX + 0.5 * podW;
  let trolleyX: number;
  let dropFrac: number;
  if (cycle < 0.35) {
    const u = cycle / 0.35;
    const sm = u * u * (3 - 2 * u);
    trolleyX = startSlotX + sm * (targetSlotX - startSlotX);
    dropFrac = 0;
  } else if (cycle < 0.6) {
    const u = (cycle - 0.35) / 0.25;
    trolleyX = targetSlotX;
    dropFrac = u * u * (3 - 2 * u);
  } else if (cycle < 0.8) {
    trolleyX = targetSlotX;
    dropFrac = 1;
  } else {
    const u = (cycle - 0.8) / 0.2;
    const sm = u * u * (3 - 2 * u);
    trolleyX = targetSlotX + sm * (startSlotX - targetSlotX);
    dropFrac = 1 - sm;
  }

  const minPodY = railY + 26;
  const maxPodY = deckY - (podH + 4) * 2;
  const podY = minPodY + dropFrac * (maxPodY - minPodY);

  // Trolley carriage & twin hoist cables
  g.rect(trolleyX - 16, railY - 4, 32, 12)
    .fill({ color: 0x1e2436, alpha: 1 })
    .stroke({ width: 1.4, color: 0xff6a00, alpha: 0.9 });
  g.moveTo(trolleyX - 10, railY + 8)
    .lineTo(trolleyX - 10, podY)
    .moveTo(trolleyX + 10, railY + 8)
    .lineTo(trolleyX + 10, podY)
    .stroke({ width: 1.4, color: 0x94a3b8, alpha: 0.85 });

  // Active hoisted pod with isolation field pulse when docked
  drawPod(trolleyX - podW * 0.5, podY, dropFrac > 0.92 ? 0x39ff14 : 0x24e5ff, dropFrac > 0.92);
  if (dropFrac > 0.92) {
    g.rect(trolleyX - podW * 0.5 - 3, podY - 3, podW + 6, podH + 6).stroke({
      width: 1.2,
      color: 0x39ff14,
      alpha: 0.45 + Math.sin(t * 16) * 0.25,
    });
  }
}

/**
 * 2 & 3. LINUX (Tux) & LINUX KERNEL DEV (Tux with yellow builder hard hat)
 * Shared unmistakable Tux mascot renderer with optional construction hard hat & wrench!
 */
function drawTuxMascot(ctx: SceneFrameCtx, builderMode: boolean): void {
  const { g, w, h, t } = ctx;
  const groundY = h * 0.84;
  const waddle = Math.sin(t * 5.4);
  const cx = w * 0.5 + Math.sin(t * 1.1) * Math.min(w * 0.14, 65);
  const bounce = Math.abs(waddle) * 7;
  const cy = groundY - 52 - bounce;

  // Ground rail + shadow
  g.moveTo(w * 0.1, groundY)
    .lineTo(w * 0.9, groundY)
    .stroke({ width: 1.5, color: builderMode ? 0xffbe2e : 0xff6a00, alpha: 0.45 });
  g.ellipse(cx, groundY + 2, 34 - bounce * 0.4, 7).fill({ color: 0x000000, alpha: 0.55 });

  // Kernel builder mode: floating glowing hex/module blocks around Tux
  if (builderMode) {
    for (let i = 0; i < 4; i++) {
      const a = t * 1.5 + (i / 4) * Math.PI * 2;
      const bx = cx + Math.cos(a) * 95;
      const by = cy - 6 + Math.sin(a) * 32;
      g.rect(bx - 8, by - 6, 16, 12)
        .fill({ color: 0x161424, alpha: 0.9 })
        .stroke({ width: 1.3, color: i % 2 === 0 ? 0x39ff14 : 0xffbe2e, alpha: 0.85 });
    }
  }

  // Orange webbed Tux feet alternating up/down
  const leftFootLift = Math.max(0, waddle) * 6;
  const rightFootLift = Math.max(0, -waddle) * 6;
  const orange = 0xff9e00;
  const orangeDark = 0xd96b00;

  // Left foot
  g.ellipse(cx - 18, groundY - 4 - leftFootLift, 16, 7.5)
    .fill({ color: orange, alpha: 1 })
    .stroke({ width: 1.4, color: orangeDark, alpha: 1 });
  // Right foot
  g.ellipse(cx + 18, groundY - 4 - rightFootLift, 16, 7.5)
    .fill({ color: orange, alpha: 1 })
    .stroke({ width: 1.4, color: orangeDark, alpha: 1 });

  // Black flippers flapping cheerfully
  const flap = Math.sin(t * 7.2) * 8;
  // Left flipper
  g.poly([
    cx - 28,
    cy - 4,
    cx - 50,
    cy + 14 - flap,
    cx - 42,
    cy + 26 - flap * 0.6,
    cx - 24,
    cy + 18,
  ])
    .fill({ color: 0x14161e, alpha: 1 })
    .stroke({ width: 1.5, color: 0x3b4054, alpha: 0.9 });

  // Right flipper (raises slightly more in builder mode holding a steel wrench!)
  const rightFlap = builderMode ? Math.sin(t * 9) * 10 - 12 : -flap;
  const rfTipX = cx + 50;
  const rfTipY = cy + 12 + rightFlap;
  g.poly([cx + 28, cy - 4, rfTipX, rfTipY, cx + 42, cy + 25 + rightFlap * 0.6, cx + 24, cy + 18])
    .fill({ color: 0x14161e, alpha: 1 })
    .stroke({ width: 1.5, color: 0x3b4054, alpha: 0.9 });

  // Steel wrench held in right flipper when in Kernel Builder mode!
  if (builderMode) {
    const wx = rfTipX + 2;
    const wy = rfTipY - 4;
    g.moveTo(wx - 4, wy + 10)
      .lineTo(wx + 12, wy - 16)
      .stroke({ width: 4.5, color: 0xbac4d4, cap: "round" });
    g.circle(wx + 14, wy - 19, 7)
      .fill({ color: 0xbac4d4, alpha: 1 })
      .stroke({ width: 1.2, color: 0x454d5e, alpha: 1 });
    g.circle(wx + 17, wy - 22, 3.6).fill({ color: 0x050507, alpha: 1 });
  }

  // Plump pear-shaped black Tux body
  g.ellipse(cx, cy + 16, 33, 36)
    .fill({ color: 0x12141c, alpha: 1 })
    .stroke({ width: 1.8, color: 0x3b4054, alpha: 0.95 });

  // Round black Tux head
  g.circle(cx, cy - 22, 24)
    .fill({ color: 0x12141c, alpha: 1 })
    .stroke({ width: 1.6, color: 0x3b4054, alpha: 0.95 });

  // Glossy black penguin forehead sheen
  if (!builderMode) {
    g.ellipse(cx - 7, cy - 35, 9, 4).fill({ color: 0x4b536b, alpha: 0.45 });
  }

  // Big bright snow-white Tux belly
  g.ellipse(cx, cy + 18, 24, 29).fill({ color: 0xf4f7fc, alpha: 0.98 });
  g.ellipse(cx, cy + 20, 20, 23).fill({ color: 0xe2e8f2, alpha: 0.45 });

  // Big expressive Tux eyes looking around
  const lookX = Math.cos(t * 1.1) * 2.2;
  for (const side of [-1, 1]) {
    const ex = cx + side * 8.5;
    const ey = cy - 24;
    g.ellipse(ex, ey, 6.2, 8.2)
      .fill({ color: 0xffffff, alpha: 1 })
      .stroke({ width: 1.2, color: 0x050507, alpha: 1 });
    g.circle(ex + lookX, ey + 0.5, 3.1).fill({ color: 0x050507, alpha: 1 });
    g.circle(ex + lookX - 1.1, ey - 1.2, 1.2).fill({ color: 0xffffff, alpha: 1 });
  }

  // Iconic wide golden-orange penguin beak
  g.poly([cx - 11, cy - 13, cx, cy - 18, cx + 11, cy - 13, cx, cy - 5])
    .fill({ color: 0xffb300, alpha: 1 })
    .stroke({ width: 1.2, color: orangeDark, alpha: 1 });
  g.moveTo(cx - 9, cy - 12)
    .lineTo(cx, cy - 10)
    .lineTo(cx + 9, cy - 12)
    .stroke({ width: 1.1, color: 0x8a3d00, alpha: 0.85 });

  // Yellow Construction Builder Hard Hat for Linux Kernel Development!
  if (builderMode) {
    const hatY = cy - 38;
    // Hard hat dome
    const domePts: number[] = [];
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI + (i / 16) * Math.PI; // PI -> 2PI (top semicircle)
      domePts.push(cx + Math.cos(a) * 24, hatY + Math.sin(a) * 18);
    }
    g.poly(domePts)
      .fill({ color: 0xffd000, alpha: 1 })
      .stroke({ width: 1.6, color: 0xb87e00, alpha: 1 });

    // Raised center safety-helmet rib ridge
    g.roundRect(cx - 4.5, hatY - 21, 9, 19, 3)
      .fill({ color: 0xffe866, alpha: 1 })
      .stroke({ width: 1.2, color: 0xb87e00, alpha: 0.9 });

    // Wide sturdy builder brim extending across forehead
    g.roundRect(cx - 29, hatY - 3, 58, 6.5, 3)
      .fill({ color: 0xffbf00, alpha: 1 })
      .stroke({ width: 1.4, color: 0x996600, alpha: 1 });

    // High-vis subtle stripe on hat band
    g.rect(cx - 20, hatY - 6, 40, 2.5).fill({ color: 0xfff8cc, alpha: 0.75 });
  }
}

/**
 * 4. MATLAB — Wireframe animation of the official MathWorks L-shaped membrane
 * (`L = 160 * membrane(1, m)`, fundamental eigenmode ∇²u + λ₁u = 0 with 270°
 * re-entrant corner) projected through the exact official MATLAB logo perspective
 * camera (CameraPosition [-145.5, -229.7, 283.6], Target [77.4, 60.2, 63.9],
 * Up [0, 0, 1], ViewAngle 36.7°, DataAspectRatio [1, 1, 0.9]).
 */
interface MembraneGrid {
  m: number;
  u: Float32Array;
}

let cachedMembrane: MembraneGrid | undefined;

function getMatlabMembrane(): MembraneGrid {
  if (cachedMembrane) return cachedMembrane;

  // 2m+1 = 21 -> 20x20 grid (crisp readable 3D wireframe density matching membrane(1, 10))
  const m = 10;
  const n = m * 2;
  const stride = n + 1;
  const u = new Float32Array(stride * stride);
  const free = new Uint8Array(stride * stride);

  // Official MATLAB membrane(1, m) layout on X = col in [0..2m], Y = row in [0..2m]:
  // Zero/clamped cutout quadrant is X <= m && Y >= m (projects to the iconic flat cyan-teal left wing!)
  for (let row = 1; row < n; row++) {
    for (let col = 1; col < n; col++) {
      if (col <= m && row >= m) continue;
      free[row * stride + col] = 1;
      u[row * stride + col] = 1.0;
    }
  }

  // Inverse power iteration solving -∇²u = λ₁u (u = 0 on ∂Ω including the 270° re-entrant corner)
  const v = new Float32Array(stride * stride);
  const omega = 1.52;
  for (let outer = 0; outer < 16; outer++) {
    v.set(u);
    for (let gs = 0; gs < 18; gs++) {
      for (let row = 1; row < n; row++) {
        for (let col = 1; col < n; col++) {
          const idx = row * stride + col;
          if (!free[idx]) continue;
          const avg =
            0.25 *
            (v[idx - 1]! + v[idx + 1]! + v[idx - stride]! + v[idx + stride]! + u[idx]! * 0.08);
          v[idx] = v[idx]! + omega * (avg - v[idx]!);
        }
      }
    }
    let maxVal = 1e-6;
    for (let k = 0; k < v.length; k++) {
      if (v[k]! > maxVal) maxVal = v[k]!;
    }
    for (let k = 0; k < u.length; k++) {
      u[k] = v[k]! / maxVal;
    }
  }

  cachedMembrane = { m, u };
  return cachedMembrane;
}

function drawMatlabMembrane({ g, w, h, t }: SceneFrameCtx): void {
  const { m, u } = getMatlabMembrane();
  const n = m * 2;
  const stride = n + 1;

  // Standing-wave oscillation of the fundamental eigenmode (cos/sin breathing around full logo amplitude)
  const waveAmp = 0.72 + 0.32 * Math.sin(t * 2.4);

  // Exact official MathWorks camera properties from "Creating the MATLAB Logo",
  // with a gentle orbital sway (±7°) so the 3D wireframe depth reads unmistakably.
  const sway = Math.sin(t * 0.7) * 0.12;
  const target = { x: 77.4, y: 60.2, z: 63.9 };
  const baseCamOff = { x: -145.5 - target.x, y: -229.7 - target.y, z: 283.6 - target.z };
  const cs = Math.cos(sway);
  const ss = Math.sin(sway);
  const cam = {
    x: target.x + baseCamOff.x * cs - baseCamOff.y * ss,
    y: target.y + baseCamOff.x * ss + baseCamOff.y * cs,
    z: target.z + baseCamOff.z,
  };

  // Account for MATLAB's DataAspectRatio = [1, 1, 0.9] -> divide Z by 0.9
  const aspectZ = 1 / 0.9;
  const camS = { x: cam.x, y: cam.y, z: cam.z * aspectZ };
  const tgtS = { x: target.x, y: target.y, z: target.z * aspectZ };

  // Build camera basis (Forward, Right, Up)
  let fx = tgtS.x - camS.x;
  let fy = tgtS.y - camS.y;
  let fz = tgtS.z - camS.z;
  const fLen = Math.hypot(fx, fy, fz) || 1;
  fx /= fLen;
  fy /= fLen;
  fz /= fLen;

  // Right = normalize(Forward x [0, 0, 1]) = normalize([fy, -fx, 0])
  const rLen = Math.hypot(fy, -fx) || 1;
  const rx = fy / rLen;
  const ry = -fx / rLen;
  const rz = 0;

  // True camera Up = Right x Forward
  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;

  // CameraViewAngle = 36.7°
  const fovRad = (36.7 * Math.PI) / 180;
  const focal = (Math.min(w, h) * 0.92) / (2 * Math.tan(fovRad * 0.5));
  const cx = w * 0.52;
  const cy = h * 0.54;

  // Project all (n+1)x(n+1) grid vertices once
  const sx = new Float32Array(stride * stride);
  const sy = new Float32Array(stride * stride);
  const sz = new Float32Array(stride * stride);
  const zv = new Float32Array(stride * stride);

  for (let row = 0; row <= n; row++) {
    const wy = 1 + (row / n) * 200; // YLim [1, 201]
    for (let col = 0; col <= n; col++) {
      const idx = row * stride + col;
      const wx = 1 + (col / n) * 200; // XLim [1, 201]
      const wz = u[idx]! * 160 * waveAmp;
      zv[idx] = u[idx]!;

      const dx = wx - camS.x;
      const dy = wy - camS.y;
      const dz = wz * aspectZ - camS.z;

      const depth = dx * fx + dy * fy + dz * fz;
      const px = dx * rx + dy * ry + dz * rz;
      const py = dx * ux + dy * uy + dz * uz;
      const invD = focal / Math.max(10, depth);

      sx[idx] = cx + px * invD;
      sy[idx] = cy - py * invD;
      sz[idx] = depth;
    }
  }

  // Painter-sorted wireframe quads (subtle dark void occluder fill + glowing MATLAB-colored wireframe)
  interface WireQuad {
    pts: number[];
    depth: number;
    edgeColor: number;
    edgeAlpha: number;
    isFlatWing: boolean;
  }

  const quads: WireQuad[] = [];
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const i00 = row * stride + col;
      const i10 = i00 + 1;
      const i11 = i00 + stride + 1;
      const i01 = i00 + stride;

      const avgU = (zv[i00]! + zv[i10]! + zv[i11]! + zv[i01]!) * 0.25;
      const isFlatWing = col < m && row >= m;

      // Color wireframe edges using MATLAB's exact dual-light palette:
      // Cyan-teal on the flat z=0 wing -> deep crimson -> fiery orange -> bright yellow crest
      let edgeColor: number;
      if (isFlatWing) {
        edgeColor = rgbHex(38, 178, 206);
      } else if (avgU < 0.22) {
        const k = avgU / 0.22;
        edgeColor = rgbHex(46 + k * 145, 130 - k * 90, 155 - k * 125);
      } else if (avgU < 0.65) {
        const k = (avgU - 0.22) / 0.43;
        edgeColor = rgbHex(210 + k * 45, 42 + k * 96, 20 + k * 4);
      } else {
        const k = Math.min(1, (avgU - 0.65) / 0.35);
        edgeColor = rgbHex(255, 138 + k * 105, 24 + k * 78);
      }

      quads.push({
        pts: [sx[i00]!, sy[i00]!, sx[i10]!, sy[i10]!, sx[i11]!, sy[i11]!, sx[i01]!, sy[i01]!],
        depth: (sz[i00]! + sz[i10]! + sz[i11]! + sz[i01]!) * 0.25,
        edgeColor,
        edgeAlpha: isFlatWing ? 0.68 : 0.78 + avgU * 0.22,
        isFlatWing,
      });
    }
  }

  // Farthest-to-nearest painter order for crisp hidden-line hollow wireframe look!
  quads.sort((a, b) => b.depth - a.depth);

  for (const q of quads) {
    g.poly(q.pts)
      .fill({ color: 0x040407, alpha: q.isFlatWing ? 0.58 : 0.74 })
      .stroke({ width: q.isFlatWing ? 1.0 : 1.25, color: q.edgeColor, alpha: q.edgeAlpha });
  }
}

/**
 * 5. SOLANA (Anchor & Pinocchio) — Ambient backdrop only.
 * The official unmodified solanaLogoMark.svg is rendered statically above the
 * stage in skills.tsx with zero animation or brand-mark modification.
 */
function drawSolanaBackdrop({ g, w, h, t }: SceneFrameCtx): void {
  const cy = h * 0.52;
  // Subtle ambient telemetry streaks in the outer backdrop (keeps clearspace around the static SVG mark)
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1;
    const laneY = cy + side * (74 + (i % 3) * 14);
    if (laneY < 16 || laneY > h - 16) continue;
    const dir = i % 2 === 0 ? 1 : -1;
    const frac = (((t * (0.9 + (i % 3) * 0.25) + i * 0.27) % 1) + 1) % 1;
    const sx = dir > 0 ? frac * w : (1 - frac) * w;
    const len = 28 + (i % 3) * 18;
    g.moveTo(sx, laneY)
      .lineTo(sx + dir * len, laneY)
      .stroke({
        width: 1,
        color: i % 2 === 0 ? 0x19fb9b : 0x9945ff,
        alpha: 0.28,
      });
  }
}

/**
 * 6. AOSP DEVELOPMENT — Green Android Bugdroid whose domed head hinges cleanly
 * open on a left pivot to reveal interlocking spinning clockwork cogs inside!
 */
function drawAospCogs({ g, w, h, t }: SceneFrameCtx): void {
  const cx = w * 0.5;
  const cy = h * 0.62;
  const green = 0x3ddc84;
  const greenDark = 0x1e8049;

  // Smooth open-hold-close cycle (starts open on frame 0 so the gears are immediately visible!)
  const cycle = Math.sin(t * 1.45 + 0.9);
  const openAmt = Math.max(0, Math.min(1, (cycle + 0.55) / 1.15)); // 0 = closed, 1 = wide open
  const tilt = -openAmt * 0.92; // radians backwards around left hinge

  // Recessed mechanical bay & interlocking spinning cogs inside the open cranium!
  if (openAmt > 0.04) {
    // Dark inner chassis dome cavity exposed behind the lifted head
    g.roundRect(cx - 32, cy - 42, 64, 34, 8)
      .fill({ color: 0x0b0a12, alpha: 0.96 })
      .stroke({ width: 1.5, color: 0xff6a00, alpha: 0.6 * openAmt });

    // 3 Meshing spinning clockwork cogs inside the open head!
    drawGear(g, cx - 12, cy - 26, 15, 11.5, 9, t * 2.4, 0xffbe2e, 0x996500);
    drawGear(g, cx + 12, cy - 22, 12.5, 9.5, 8, -t * 2.7 + 0.3, 0x24e5ff, 0x0e6e85);
    drawGear(g, cx + 2, cy - 40, 10, 7.5, 7, -t * 3.1, 0x39ff14, 0x166e08);
  }

  // Android body (torso, arms, legs)
  // Arms
  g.roundRect(cx - 48, cy - 4, 12, 38, 6).fill({ color: green, alpha: 1 });
  g.roundRect(cx + 36, cy - 4, 12, 38, 6).fill({ color: green, alpha: 1 });
  // Legs
  g.roundRect(cx - 22, cy + 44, 13, 22, 6).fill({ color: green, alpha: 1 });
  g.roundRect(cx + 9, cy + 44, 13, 22, 6).fill({ color: green, alpha: 1 });
  // Main torso
  g.roundRect(cx - 34, cy - 6, 68, 54, 8)
    .fill({ color: green, alpha: 1 })
    .stroke({ width: 1.4, color: greenDark, alpha: 0.8 });

  // Small mechanical collar seam where the head hinges
  g.rect(cx - 34, cy - 11, 68, 4).fill({ color: 0x1c1a28, alpha: 1 });

  // Hinged Android Domed Head pivoting cleanly around the left hinge (cx - 34, cy - 11)
  const hingeX = cx - 34;
  const hingeY = cy - 11;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const hp = (lx: number, ly: number): [number, number] => [
    hingeX + lx * ct - ly * st,
    hingeY + lx * st + ly * ct,
  ];

  // Antennae attached to the hinged dome
  const [a10x, a10y] = hp(20, -29);
  const [a11x, a11y] = hp(10, -47);
  const [a20x, a20y] = hp(48, -29);
  const [a21x, a21y] = hp(58, -47);
  g.moveTo(a10x, a10y)
    .lineTo(a11x, a11y)
    .moveTo(a20x, a20y)
    .lineTo(a21x, a21y)
    .stroke({ width: 3.5, color: green, cap: "round" });

  // Semicircular Android dome polygon (rotated around hinge)
  const domePts: number[] = [];
  const domeSteps = 20;
  for (let i = 0; i <= domeSteps; i++) {
    const a = Math.PI + (i / domeSteps) * Math.PI; // PI -> 2PI
    const lx = 34 + Math.cos(a) * 34;
    const ly = Math.sin(a) * 34;
    const [px, py] = hp(lx, ly);
    domePts.push(px, py);
  }
  g.poly(domePts)
    .fill({ color: green, alpha: 1 })
    .stroke({ width: 1.4, color: greenDark, alpha: 0.85 });

  // Android eyes on the hinged dome
  for (const exLocal of [20, 48]) {
    const [ex, ey] = hp(exLocal, -14);
    g.circle(ex, ey, 4.2).fill({ color: 0x050507, alpha: 1 });
  }

  // Mechanical hinge pin glowing amber on the left pivot
  g.circle(hingeX, hingeY, 4.2)
    .fill({ color: 0xffbe2e, alpha: 1 })
    .stroke({ width: 1.2, color: 0x050507, alpha: 1 });
}

/**
 * 7. AI: PYTORCH — Original dynamic autograd computation graph: forward activation
 * pulses sweep left-to-right across a dynamic DAG, followed by fiery backpropagation
 * gradient waves returning right-to-left (100% original, no trademarked logo).
 */
function drawAiPyTorch({ g, w, h, t }: SceneFrameCtx): void {
  const cx = w * 0.5;
  const cy = h * 0.52;
  const spanX = Math.min(w * 0.68, 370);
  const spanY = Math.min(h * 0.56, 130);

  // Dynamic DAG node layout: Input(2) -> HiddenA(3) -> Branch/Residual(2) -> Loss(1)
  const nodes: Array<{ x: number; y: number; layer: number }> = [
    { x: cx - spanX * 0.5, y: cy - spanY * 0.34, layer: 0 },
    { x: cx - spanX * 0.5, y: cy + spanY * 0.34, layer: 0 },
    { x: cx - spanX * 0.16, y: cy - spanY * 0.48, layer: 1 },
    { x: cx - spanX * 0.16, y: cy, layer: 1 },
    { x: cx - spanX * 0.16, y: cy + spanY * 0.48, layer: 1 },
    { x: cx + spanX * 0.18, y: cy - spanY * 0.3, layer: 2 },
    { x: cx + spanX * 0.18, y: cy + spanY * 0.3, layer: 2 },
    { x: cx + spanX * 0.5, y: cy, layer: 3 },
  ];

  const edges: Array<[number, number]> = [
    [0, 2],
    [0, 3],
    [1, 3],
    [1, 4],
    [2, 5],
    [3, 5],
    [3, 6],
    [4, 6],
    [5, 7],
    [6, 7],
    [2, 7], // residual skip connection
  ];

  // Alternate smoothly between Forward Pass (0..0.5, green/amber) & Backward Pass (0.5..1.0, fiery red-orange)
  const cycle = (t * 0.42) % 1;
  const isBackward = cycle >= 0.5;
  const passPos = isBackward ? 1 - (cycle - 0.5) * 2 : cycle * 2; // 0 -> 1 forward, 1 -> 0 backward
  const waveX = cx - spanX * 0.5 + passPos * spanX;

  // Draw directed graph edges + animated gradient/activation signal pulses
  for (const [aIdx, bIdx] of edges) {
    const a = nodes[aIdx]!;
    const b = nodes[bIdx]!;
    const midX = (a.x + b.x) * 0.5;
    const dist = Math.abs(midX - waveX);
    const active = Math.max(0, 1 - dist / (spanX * 0.32));

    g.moveTo(a.x, a.y)
      .lineTo(b.x, b.y)
      .stroke({
        width: 1.2 + active * 1.8,
        color: isBackward ? 0xee4c2c : 0x39ff14,
        alpha: 0.24 + active * 0.72,
      });

    if (active > 0.12) {
      const u = isBackward
        ? Math.max(0, Math.min(1, (b.x - waveX) / Math.max(1, b.x - a.x)))
        : Math.max(0, Math.min(1, (waveX - a.x) / Math.max(1, b.x - a.x)));
      const px = isBackward ? b.x - u * (b.x - a.x) : a.x + u * (b.x - a.x);
      const py = isBackward ? b.y - u * (b.y - a.y) : a.y + u * (b.y - a.y);
      g.circle(px, py, 3.4).fill({
        color: isBackward ? 0xffbe2e : 0xa6ff96,
        alpha: active,
      });
    }
  }

  // Draw tensor operator nodes
  for (const node of nodes) {
    const dist = Math.abs(node.x - waveX);
    const hot = Math.max(0, 1 - dist / (spanX * 0.22));
    const r = node.layer === 3 ? 13 : 10;
    const ringCol = isBackward ? 0xee4c2c : 0xff6a00;

    if (hot > 0.1) {
      g.circle(node.x, node.y, r + 5 * hot).fill({ color: ringCol, alpha: hot * 0.25 });
    }
    g.circle(node.x, node.y, r)
      .fill({ color: hot > 0.45 ? ringCol : 0x13111c, alpha: 0.98 })
      .stroke({ width: 1.8, color: hot > 0.3 ? 0xffe49e : ringCol, alpha: 0.95 });
    g.circle(node.x, node.y, 3.2).fill({
      color: isBackward ? 0xffbe2e : 0x39ff14,
      alpha: 0.9,
    });
  }
}

/**
 * 8. AI: TENSORFLOW — Original isometric 3D tensor-block dataflow stream:
 * wireframe 3D tensor cubes flowing through matrix transformation planes
 * (100% original visualization, no trademarked TensorFlow T+F logo).
 */
function drawAiTensorFlow({ g, w, h, t }: SceneFrameCtx): void {
  const cy = h * 0.54;
  const spanX = Math.min(w * 0.72, 390);
  const leftX = w * 0.5 - spanX * 0.5;

  // Dataflow highway rails connecting 3 tensor transformation gates
  for (const lane of [-18, 0, 18]) {
    g.moveTo(leftX - 18, cy + lane)
      .lineTo(leftX + spanX + 18, cy + lane)
      .stroke({ width: 1.1, color: 0xff6f00, alpha: 0.35 });
  }

  // Isometric wireframe tensor cube helper
  const drawTensorCube = (cx: number, y: number, s: number, col: number, fillAlpha: number) => {
    const ix = s * 0.866;
    const iy = s * 0.48;
    // Top diamond
    g.poly([cx, y - s, cx + ix, y - s + iy, cx, y - s + iy * 2, cx - ix, y - s + iy])
      .fill({ color: col, alpha: fillAlpha })
      .stroke({ width: 1.3, color: col, alpha: 0.95 });
    // Left face
    g.poly([cx - ix, y - s + iy, cx, y - s + iy * 2, cx, y + iy * 2, cx - ix, y + iy])
      .fill({ color: col, alpha: fillAlpha * 0.65 })
      .stroke({ width: 1.2, color: col, alpha: 0.9 });
    // Right face
    g.poly([cx + ix, y - s + iy, cx, y - s + iy * 2, cx, y + iy * 2, cx + ix, y + iy])
      .fill({ color: col, alpha: fillAlpha * 0.4 })
      .stroke({ width: 1.2, color: col, alpha: 0.9 });
  };

  // 3 Isometric matrix operator planes along the dataflow pipeline
  const gateFracs = [0.22, 0.52, 0.82];
  for (let i = 0; i < gateFracs.length; i++) {
    const gx = leftX + gateFracs[i]! * spanX;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.8 - i * 1.4);
    g.poly([gx - 12, cy - 48, gx + 14, cy - 34, gx + 14, cy + 46, gx - 12, cy + 32])
      .fill({ color: 0x16111c, alpha: 0.72 })
      .stroke({ width: 1.5, color: pulse > 0.6 ? 0x39ff14 : 0xff8f00, alpha: 0.85 });
  }

  // Streaming 3D tensor blocks transforming size & rank as they pass through operator gates
  for (let i = 0; i < 5; i++) {
    const u = (((t * 0.34 + i / 5) % 1) + 1) % 1;
    const tx = leftX - 10 + u * (spanX + 20);
    const ty = cy + Math.sin(u * Math.PI * 2 + i) * 14;
    const cubeSize = u < 0.35 ? 16 : u < 0.68 ? 13 : 10;
    const col = u < 0.35 ? 0xffa800 : u < 0.68 ? 0xff6f00 : 0x39ff14;
    drawTensorCube(tx, ty, cubeSize, col, 0.22);
  }
}

/**
 * 9. AI: SCIKIT-LEARN — Official scikit-learn orange (#F7931E) & steel-blue (#3499CD)
 * orbital swooshes framing an animated ML cluster scatter plot + live decision boundary.
 */
function drawAiSklearn({ g, w, h, t }: SceneFrameCtx): void {
  const cx = w * 0.5;
  const cy = h * 0.52;
  const rx = Math.min(w * 0.28, 138);
  const ry = Math.min(h * 0.34, 72);

  // Iconic scikit-learn interlocking orange & blue elliptical orbital arcs
  const drawArc = (rot: number, color: number, a0: number, a1: number, width: number) => {
    const steps = 28;
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (i / steps) * (a1 - a0);
      const lx = Math.cos(a) * rx;
      const ly = Math.sin(a) * ry;
      const px = cx + lx * cr - ly * sr;
      const py = cy + lx * sr + ly * cr;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke({ width, color, alpha: 0.95, cap: "round" });
  };

  const drift = Math.sin(t * 1.1) * 0.14;
  drawArc(-0.34 + drift, 0xf7931e, -0.2, Math.PI * 1.15, 7);
  drawArc(-0.34 + drift, 0x3499cd, Math.PI * 0.85, Math.PI * 2.1, 7);

  // Animated curved SVM / classifier decision boundary sweeping subtly through the center
  g.moveTo(cx - rx * 0.65, cy + ry * 0.72);
  for (let i = 1; i <= 18; i++) {
    const u = i / 18;
    const x = cx - rx * 0.65 + u * (rx * 1.3);
    const y = cy + (0.72 - u * 1.44) * ry + Math.sin(u * Math.PI * 2 + t * 2.4) * 14;
    g.lineTo(x, y);
  }
  g.stroke({ width: 2, color: 0x39ff14, alpha: 0.82 });

  // Orange cluster (upper-left) vs Blue cluster (lower-right) breathing subtly
  const orangePts: Array<[number, number]> = [
    [-0.45, -0.32],
    [-0.28, -0.48],
    [-0.18, -0.18],
    [-0.55, -0.05],
    [-0.36, -0.08],
    [-0.08, -0.44],
  ];
  const bluePts: Array<[number, number]> = [
    [0.42, 0.34],
    [0.24, 0.46],
    [0.18, 0.16],
    [0.54, 0.08],
    [0.34, 0.04],
    [0.08, 0.42],
  ];

  for (let i = 0; i < orangePts.length; i++) {
    const [ox, oy] = orangePts[i]!;
    const jx = Math.sin(t * 2.4 + i * 1.7) * 4;
    const jy = Math.cos(t * 2.1 + i * 1.3) * 4;
    g.circle(cx + ox * rx + jx, cy + oy * ry + jy, 5.2)
      .fill({ color: 0xf7931e, alpha: 0.98 })
      .stroke({ width: 1.4, color: 0xfff0cc, alpha: 0.85 });
  }
  for (let i = 0; i < bluePts.length; i++) {
    const [bx, by] = bluePts[i]!;
    const jx = Math.cos(t * 2.3 + i * 1.9) * 4;
    const jy = Math.sin(t * 2.0 + i * 1.5) * 4;
    g.circle(cx + bx * rx + jx, cy + by * ry + jy, 5.2)
      .fill({ color: 0x3499cd, alpha: 0.98 })
      .stroke({ width: 1.4, color: 0xd0f0ff, alpha: 0.85 });
  }
}

/**
 * 10. AI: DIFFUSERS — Visual Denoising Diffusion Process (x_T -> x_0 -> x_T):
 * A 24x16 latent pixel frame progressively denoises from pure Gaussian static
 * into a crisp retro synthwave sunset-over-mountains scene, paired with a live
 * noise-schedule progress bar (100% original, no trademarked logo).
 */
function drawAiDiffusers({ g, w, h, t }: SceneFrameCtx): void {
  const cols = 24;
  const rows = 15;
  const cell = Math.min(Math.floor((w * 0.52) / cols), Math.floor((h * 0.64) / rows), 11);
  const frameW = cols * cell;
  const frameH = rows * cell;
  const fx = (w - frameW) * 0.5;
  const fy = h * 0.46 - frameH * 0.5;

  // Cyclic denoising schedule: smooth hold at crisp x_0, forward diffuse to x_T, reverse denoise back to x_0
  const phase = (t * 0.22) % 1;
  let sigma: number; // 0 = clean x_0, 1 = pure Gaussian noise x_T
  if (phase < 0.25) {
    sigma = 0; // hold clean denoised image
  } else if (phase < 0.55) {
    const u = (phase - 0.25) / 0.3;
    sigma = u * u * (3 - 2 * u); // forward diffusion: adding noise
  } else if (phase < 0.68) {
    sigma = 1; // pure latent Gaussian static
  } else {
    const u = (phase - 0.68) / 0.32;
    sigma = 1 - u * u * (3 - 2 * u); // reverse denoising: x_T -> x_0
  }

  // Subtle latent frame bezel
  g.rect(fx - 5, fy - 5, frameW + 10, frameH + 10)
    .fill({ color: 0x050508, alpha: 0.96 })
    .stroke({ width: 1.5, color: sigma < 0.25 ? 0x39ff14 : 0xff6a00, alpha: 0.85 });

  // Deterministic pixel noise hash animated cleanly at discrete diffusion timesteps (~12 steps/sec)
  const stepTick = Math.floor(t * 12);
  const hash = (a: number, b: number, c: number): number => {
    const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };

  // Render target x_0 (retro 80s glowing sun over dark purple/indigo wireframe mountains) blended with Gaussian noise
  for (let r = 0; r < rows; r++) {
    const ny = r / (rows - 1); // 0 top -> 1 bottom
    for (let c = 0; c < cols; c++) {
      const nx = c / (cols - 1); // 0 left -> 1 right

      // Clean target image x_0 RGB in [0..255]:
      let tr: number;
      let tg: number;
      let tb: number;

      // Mountain ridge height curve across x
      const mtnY =
        0.64 - Math.max(0, 0.26 - Math.abs(nx - 0.28) * 1.15, 0.32 - Math.abs(nx - 0.72) * 1.05);
      // Glowing sun disc centered at (0.5, 0.42)
      const sunDist = Math.hypot((nx - 0.5) * 1.55, ny - 0.42);

      if (ny >= mtnY) {
        // Dark purple-indigo mountains with bright neon ridge highlight
        const onRidge = ny - mtnY < 0.08;
        tr = onRidge ? 255 : 44 + (1 - ny) * 45;
        tg = onRidge ? 110 : 18 + (1 - ny) * 20;
        tb = onRidge ? 220 : 112 + (1 - ny) * 75;
      } else if (sunDist < 0.24) {
        // Retro amber-gold gradient sun
        const k = (ny - 0.18) / 0.45;
        tr = 255;
        tg = Math.max(60, 238 - k * 175);
        tb = Math.max(15, 95 - k * 80);
      } else {
        // Deep retro twilight sky
        tr = 16 + ny * 68;
        tg = 10 + ny * 18;
        tb = 42 + (1 - ny) * 44;
      }

      // Additive isotropic noise blended via sqrt(1 - sigma^2) * x_0 + sigma * eps
      const nr = hash(c, r, stepTick * 3 + 1) * 255;
      const ng = hash(c, r, stepTick * 3 + 2) * 255;
      const nb = hash(c, r, stepTick * 3 + 3) * 255;

      const signalW = Math.sqrt(Math.max(0, 1 - sigma * sigma));
      const cr = tr * signalW + nr * sigma;
      const cg = tg * signalW + ng * sigma;
      const cb = tb * signalW + nb * sigma;

      g.rect(fx + c * cell, fy + r * cell, cell - 1, cell - 1).fill({
        color: rgbHex(cr, cg, cb),
        alpha: 0.98,
      });
    }
  }

  // Bottom noise-schedule progress bar (shows current denoising level sigma_t)
  const barY = fy + frameH + 14;
  g.rect(fx, barY, frameW, 6)
    .fill({ color: 0x0b0a12, alpha: 1 })
    .stroke({ width: 1, color: 0x4b4156, alpha: 0.9 });
  const fillW = Math.max(2, frameW * (1 - sigma));
  g.rect(fx + 1, barY + 1, fillW - 2, 4).fill({
    color: sigma < 0.25 ? 0x39ff14 : 0xff6a00,
    alpha: 0.95,
  });
}

// Canonical centered NixOS lambda polygon (unit radius ~12); rotated in 60° steps to form the snowflake.
const NIX_LAMBDA_VERTS: ReadonlyArray<readonly [number, number]> = [
  [-4.648, -10.4085],
  [-6.012, -10.4065],
  [-6.68, -9.2505],
  [-5.123, -6.5375],
  [-8.26, -6.5455],
  [-9.58, -4.2055],
  [2.11, -4.2055],
  [0.757, -6.5375],
  [-2.435, -6.5435],
];

/**
 * 11. NIXOS — Canonical 6-lambda NixOS snowflake logo (#5277C3 & #7EBAE4)
 * rotating smoothly inside a retro hexagonal declarative-build containment ring.
 */
function drawNixOsSnowflake({ g, w, h, t }: SceneFrameCtx): void {
  const cx = w * 0.5;
  const cy = h * 0.52;
  const radius = Math.min(w * 0.23, h * 0.37, 82);
  const unitScale = radius / 12;

  // Counter-rotating outer hexagonal containment ring with vertex ticks
  const outerR = radius * 1.26;
  const ringRot = -t * 0.16;
  const hexPts: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a = ringRot + (i * Math.PI) / 3;
    const vx = cx + Math.cos(a) * outerR;
    const vy = cy + Math.sin(a) * outerR;
    hexPts.push(vx, vy);
  }
  g.poly(hexPts).stroke({ width: 1.2, color: 0x7ebae4, alpha: 0.34 });

  // Orbiting derivation-hash nodes along the outer hexagon perimeter
  for (let i = 0; i < 6; i++) {
    const a = ringRot + (i * Math.PI) / 3;
    const vx = cx + Math.cos(a) * outerR;
    const vy = cy + Math.sin(a) * outerR;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.2 - i * 1.05);
    g.circle(vx, vy, 2.4 + pulse * 1.2).fill({
      color: pulse > 0.78 ? 0x39ff14 : i % 2 === 0 ? 0x5277c3 : 0x7ebae4,
      alpha: 0.65 + pulse * 0.35,
    });
  }

  // Subtle central hex core aura inside the snowflake cavity
  const corePulse = 0.5 + 0.5 * Math.sin(t * 2.4);
  const corePts: number[] = [];
  const rot = t * 0.22;
  const coreR = unitScale * (2.6 + corePulse * 0.45);
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3 + Math.PI / 6;
    corePts.push(cx + Math.cos(a) * coreR, cy + Math.sin(a) * coreR);
  }
  g.poly(corePts)
    .fill({ color: 0x7ebae4, alpha: 0.08 + corePulse * 0.08 })
    .stroke({ width: 1, color: 0x7ebae4, alpha: 0.25 + corePulse * 0.2 });

  // Six interlocking NixOS lambdas alternating official dark blue (#5277C3) & light blue (#7EBAE4)
  const breathe = 1 + Math.sin(t * 2.0) * 0.025;
  const s = unitScale * breathe;
  for (let k = 0; k < 6; k++) {
    const a = rot + (k * Math.PI) / 3;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pts: number[] = [];
    for (const [lx, ly] of NIX_LAMBDA_VERTS) {
      pts.push(cx + (lx * ca - ly * sa) * s, cy + (lx * sa + ly * ca) * s);
    }
    const isDark = k % 2 === 0;
    const fillCol = isDark ? 0x5277c3 : 0x7ebae4;
    const strokeCol = isDark ? 0x89aef0 : 0xbce3ff;
    g.poly(pts)
      .fill({ color: fillCol, alpha: 0.98 })
      .stroke({ width: 1.15, color: strokeCol, alpha: 0.65 });
  }
}

export const ECOSYSTEM_SCENE_DRAWERS: Record<string, (ctx: SceneFrameCtx) => void> = {
  "docker-containers": drawDockerContainers,
  "linux-tux": (ctx) => drawTuxMascot(ctx, false),
  "linux-tux-builder": (ctx) => drawTuxMascot(ctx, true),
  "matlab-membrane": drawMatlabMembrane,
  "nixos-snowflake": drawNixOsSnowflake,
  "solana-pulse": drawSolanaBackdrop,
  "aosp-cogs": drawAospCogs,
  "ai-pytorch": drawAiPyTorch,
  "ai-tensorflow": drawAiTensorFlow,
  "ai-sklearn": drawAiSklearn,
  "ai-diffusers": drawAiDiffusers,
};
