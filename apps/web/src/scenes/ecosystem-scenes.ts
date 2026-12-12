import { FillGradient, type Graphics } from "pixi.js";
import type { SceneFrameCtx } from "./language-scenes.ts";

// Cached per-bar GPU FillGradients forming the official Solana vertical-diagonal mint -> cyan -> purple emblem
let solanaGrads: [FillGradient, FillGradient, FillGradient] | undefined;
function getSolanaGradients(): [FillGradient, FillGradient, FillGradient] {
  if (!solanaGrads) {
    solanaGrads = [
      new FillGradient({
        type: "linear",
        start: { x: 0, y: 0.5 },
        end: { x: 1, y: 0.5 },
        colorStops: [
          { offset: 0, color: "#03E1FF" },
          { offset: 0.45, color: "#00F2B4" },
          { offset: 1, color: "#00FFA3" },
        ],
        textureSpace: "local",
      }),
      new FillGradient({
        type: "linear",
        start: { x: 0, y: 0.5 },
        end: { x: 1, y: 0.5 },
        colorStops: [
          { offset: 0, color: "#9945FF" },
          { offset: 0.5, color: "#4B9BFF" },
          { offset: 1, color: "#03E1FF" },
        ],
        textureSpace: "local",
      }),
      new FillGradient({
        type: "linear",
        start: { x: 0, y: 0.5 },
        end: { x: 1, y: 0.5 },
        colorStops: [
          { offset: 0, color: "#DC1FFF" },
          { offset: 0.55, color: "#9945FF" },
          { offset: 1, color: "#36C5FF" },
        ],
        textureSpace: "local",
      }),
    ];
  }
  return solanaGrads;
}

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
 * 1. DOCKER — Authentic swimming Docker Moby whale carrying the classic stepped
 * grid of shipping containers over animated waves with subtle tail flutter.
 */
function drawDockerWhale({ g, w, h, t }: SceneFrameCtx): void {
  const waterY = h * 0.69;
  const swimX = w * 0.5 + Math.sin(t * 0.85) * Math.min(w * 0.14, 72);
  const bobY = Math.sin(t * 2.5) * 6;
  const wy = waterY - 12 + bobY;
  const s = Math.min(h * 0.0052, 1.22);

  // Back ambient wave line
  g.moveTo(0, waterY - 4);
  for (let x = 0; x <= w; x += 18) {
    const y = waterY - 4 + Math.sin(x * 0.025 - t * 2.2) * 5;
    g.lineTo(x, y);
  }
  g.stroke({ width: 1.4, color: 0x1d63ed, alpha: 0.35 });

  // Local transform helper with gentle swimming pitch
  const pitch = Math.sin(t * 2.5 - 0.5) * 0.055;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const pt = (lx: number, ly: number): [number, number] => {
    const sx = lx * s;
    const sy = ly * s;
    return [swimX + sx * cp - sy * sp, wy + sx * sp + sy * cp];
  };

  const dockerBlue = 0x1d63ed;
  const dockerBright = 0x2496ed;

  // Classic stepped Docker container grid sitting directly on the whale's flat back deck:
  // Bottom row (5 boxes), Middle row (3 boxes), Top row (1 box)
  const boxW = 16.5;
  const boxH = 14;
  const gap = 2.6;
  const stepX = boxW + gap;
  const stepY = boxH + gap;
  const deckY = -12;
  const row0Left = -56;

  const containers: Array<[number, number]> = [
    // Bottom row: 5 containers
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
    [4, 0],
    // Middle row: 3 containers
    [1, 1],
    [2, 1],
    [3, 1],
    // Top row: 1 container
    [2, 2],
  ];

  for (const [col, row] of containers) {
    const bx = row0Left + col * stepX;
    const by = deckY - (row + 1) * stepY;
    const [p0x, p0y] = pt(bx, by);
    const [p1x, p1y] = pt(bx + boxW, by);
    const [p2x, p2y] = pt(bx + boxW, by + boxH);
    const [p3x, p3y] = pt(bx, by + boxH);
    g.poly([p0x, p0y, p1x, p1y, p2x, p2y, p3x, p3y]).fill({
      color: row === 2 ? dockerBright : dockerBlue,
      alpha: 1,
    });
    // Subtle vertical container ribs
    for (const rib of [0.33, 0.66]) {
      const [r0x, r0y] = pt(bx + boxW * rib, by + 2.5);
      const [r1x, r1y] = pt(bx + boxW * rib, by + boxH - 2.5);
      g.moveTo(r0x, r0y).lineTo(r1x, r1y).stroke({ width: 1, color: 0x0b2d7a, alpha: 0.45 });
    }
  }

  // Iconic Docker Moby whale body silhouette (flat back deck -> rounded chin -> sweeping belly -> rear stem)
  const bodyRaw: Array<[number, number]> = [
    [-70, -7], // rear back corner
    [48, -7], // front back corner
    [52, -16], // front nose lip
    [60, -21], // upper tail-like snout curl? Wait: Docker whale has tail on RIGHT in official logo!
  ];
  // Official Docker logo has the whale facing LEFT with its sweeping tail fin on the RIGHT!
  // Let's draw it facing RIGHT cleanly (symmetric mirror of official Moby) with smooth iconic whale silhouette:
  bodyRaw.length = 0;
  // Flat top back deck -> smooth rounded forehead -> smiling chin -> sweeping curved belly -> narrow tail stem
  const whalePts: number[] = [];
  const rawWhale: Array<[number, number]> = [
    [-64, -8], // back tail junction
    [44, -8], // front top deck
    [54, -7], // forehead top
    [64, -2], // forehead curve
    [70, 6], // nose tip
    [70, 14], // upper mouth
    [60, 17], // smile corner
    [67, 21], // lower jaw chin
    [58, 30], // throat curve
    [40, 38], // deep rounded chest
    [14, 42], // lowest belly
    [-16, 40], // mid belly
    [-42, 31], // rear belly sweep
    [-60, 17], // tail peduncle lower
    [-74, 4], // tail stem tip
    [-72, -4], // tail stem upper
  ];
  for (const [rx, ry] of rawWhale) {
    const [px, py] = pt(rx, ry);
    whalePts.push(px, py);
  }
  g.poly(whalePts).fill({ color: dockerBlue, alpha: 1 });

  // Lighter lower-belly hydrodynamic highlight stripe (subtle signature Docker belly curve)
  const bellyPts: number[] = [];
  const rawBelly: Array<[number, number]> = [
    [62, 23],
    [52, 31],
    [34, 37],
    [10, 40],
    [-16, 38],
    [-38, 30],
    [-20, 33],
    [8, 34],
    [36, 30],
    [55, 23],
  ];
  for (const [rx, ry] of rawBelly) {
    const [px, py] = pt(rx, ry);
    bellyPts.push(px, py);
  }
  g.poly(bellyPts).fill({ color: 0x5ab8ff, alpha: 0.35 });

  // Animated forked whale tail flukes on the left!
  const tailWag = Math.sin(t * 5.2) * 5;
  const upperFluke: Array<[number, number]> = [
    [-71, -1],
    [-85, -16 + tailWag * 0.5],
    [-96, -26 + tailWag],
    [-82, -23 + tailWag * 0.8],
    [-69, -11],
  ];
  const lowerFluke: Array<[number, number]> = [
    [-71, 3],
    [-90, -2 - tailWag * 0.4],
    [-104, 6 - tailWag * 0.8],
    [-88, 12 - tailWag * 0.5],
    [-69, 9],
  ];
  for (const fluke of [upperFluke, lowerFluke]) {
    const fPts: number[] = [];
    for (const [rx, ry] of fluke) {
      const [px, py] = pt(rx, ry);
      fPts.push(px, py);
    }
    g.poly(fPts).fill({ color: dockerBlue, alpha: 1 });
  }

  // Crisp white circular eye dot on the front right cheek
  const [ex, ey] = pt(49, 8);
  g.circle(ex, ey, 4.2 * s).fill({ color: 0xffffff, alpha: 1 });
  g.circle(ex + 1 * s, ey, 1.8 * s).fill({ color: 0x06132b, alpha: 1 });

  // Subtle water spout droplets puffing above the forehead
  const spoutCycle = (t * 0.9) % 1;
  if (spoutCycle < 0.55) {
    const u = spoutCycle / 0.55;
    for (const side of [-1, 1]) {
      const [sx, sy] = pt(50 + side * u * 18, -12 - Math.sin(u * Math.PI) * 24);
      g.circle(sx, sy, (1 - u) * 3.2 + 1).fill({ color: 0x6dd5ff, alpha: (1 - u) * 0.85 });
    }
  }

  // Foreground animated wave crest sweeping across the whale's waterline
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 14) {
    const y = waterY + 12 + Math.sin(x * 0.03 + t * 3.1) * 6;
    g.lineTo(x, y);
  }
  g.lineTo(w, h)
    .fill({ color: 0x081a38, alpha: 0.72 })
    .stroke({ width: 2, color: 0x2496ed, alpha: 0.85 });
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
 * 5. SOLANA (Anchor & Pinocchio) — Official 3 slanted Solana parallelograms
 * rendered with the authentic Solana mint -> cyan -> purple gradient, animated
 * kinetic shearing wave, and high-throughput finality streaks.
 */
function drawSolanaPulse({ g, w, h, t }: SceneFrameCtx): void {
  const cx = w * 0.5;
  const cy = h * 0.52;
  const barW = Math.min(w * 0.36, 178);
  const barH = Math.min(h * 0.115, 27);
  const gap = barH * 1.48;
  const skew = barH * 0.92;
  const grads = getSolanaGradients();

  // High-speed TPS finality streaks racing behind the emblem
  for (let i = 0; i < 8; i++) {
    const laneY = cy - gap * 1.6 + (i / 7) * (gap * 3.2);
    const dir = i % 2 === 0 ? 1 : -1;
    const frac = (((t * (1.5 + (i % 3) * 0.4) + i * 0.23) % 1) + 1) % 1;
    const sx = dir > 0 ? frac * w : (1 - frac) * w;
    const len = 34 + (i % 3) * 26;
    g.moveTo(sx, laneY)
      .lineTo(sx + dir * len, laneY)
      .stroke({
        width: 1.2,
        color: i % 2 === 0 ? 0x00ffa3 : 0x9945ff,
        alpha: 0.3,
      });
  }

  // 3 Official Solana Bars:
  // Bar 0 (top): right-leaning (top shifted right by +skew)
  // Bar 1 (middle): left-leaning (top shifted left by -skew)
  // Bar 2 (bottom): right-leaning (top shifted right by +skew)
  const bars: Array<{ y: number; lean: 1 | -1; phase: number }> = [
    { y: cy - gap, lean: 1, phase: 0 },
    { y: cy, lean: -1, phase: 1.4 },
    { y: cy + gap, lean: 1, phase: 2.8 },
  ];

  for (let bi = 0; bi < bars.length; bi++) {
    const bar = bars[bi]!;
    const slide = Math.sin(t * 2.8 + bar.phase) * 9 * bar.lean;
    const bx = cx + slide;
    const halfW = barW * 0.5;
    const halfH = barH * 0.5;
    const topShift = bar.lean * skew * 0.5;
    const botShift = -topShift;

    const pts = [
      bx - halfW + topShift,
      bar.y - halfH,
      bx + halfW + topShift,
      bar.y - halfH,
      bx + halfW + botShift,
      bar.y + halfH,
      bx - halfW + botShift,
      bar.y + halfH,
    ];

    // Subtle soft glow silhouette behind bar
    g.poly(pts).stroke({ width: 5, color: bi === 2 ? 0x9945ff : 0x00ffa3, alpha: 0.16 });
    // Authentic Solana gradient fill + crisp bright top specular hairline
    g.poly(pts).fill(grads[bi]!).stroke({ width: 1.1, color: 0xffffff, alpha: 0.32 });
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
 * 7. AI: PYTORCH — Official PyTorch #EE4C2C teardrop-ring mark: exact 225°
 * circular arc from -45° (flat radial end) clockwise to -135°, transitioning
 * tangentially at 45° up-right to a crisp vertical-cut flame tip at x = cx,
 * paired with the floating upper-right circular dot and rising fiery embers.
 */
function drawAiPyTorch({ g, w, h, t }: SceneFrameCtx): void {
  const cx = w * 0.5;
  const cy = h * 0.58;
  const pulse = 1 + Math.sin(t * 3.8) * 0.03;
  const rOut = Math.min(h * 0.27, 54) * pulse;
  const rIn = rOut * 0.76; // exact official PyTorch uniform band thickness
  const torchRed = 0xee4c2c;
  const flameOrange = 0xff822e;

  // Rising glowing ember particles behind the flame mark
  for (let i = 0; i < 12; i++) {
    const life = (((t * 0.68 + i / 12) % 1) + 1) % 1;
    const px = cx + Math.sin(i * 2.3 + t * 1.9) * (rOut * 0.85);
    const py = cy + rOut * 0.45 - life * (h * 0.74);
    const sz = (1 - life) * 3.2 + 0.9;
    g.circle(px, py, sz).fill({
      color: i % 2 === 0 ? flameOrange : 0xffdf73,
      alpha: Math.sin(life * Math.PI) * 0.72,
    });
  }

  // Build exact closed polygon for the official PyTorch teardrop ring:
  // Outer boundary: flat cut at -PI/4 -> clockwise arc to +5*PI/4 (-135°) -> 45° tangent to sharp tip (cx, cy - rOut*sqrt(2))
  // Vertical knife-cut straight down to inner tip (cx, cy - rIn*sqrt(2))
  // Inner boundary: 45° tangent back to -135° -> counter-clockwise arc back to -PI/4
  const startA = -Math.PI * 0.25; // -45° (top-right flat radial cut)
  const endA = Math.PI * 1.25; // +225° === -135° (top-left tangent point)
  const arcSteps = 44;
  const sqrt2 = Math.SQRT2;

  const pts: number[] = [];
  // Outer arc clockwise (-45° -> 225°)
  for (let i = 0; i <= arcSteps; i++) {
    const a = startA + (i / arcSteps) * (endA - startA);
    pts.push(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
  }
  // Sharp vertical-cut flame tip at x = cx
  pts.push(cx, cy - rOut * sqrt2);
  pts.push(cx, cy - rIn * sqrt2);
  // Inner arc counter-clockwise (225° -> -45°)
  for (let i = arcSteps; i >= 0; i--) {
    const a = startA + (i / arcSteps) * (endA - startA);
    pts.push(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
  }

  // Subtle warm outer glow + razor-crisp official #EE4C2C PyTorch silhouette
  g.poly(pts).stroke({ width: 6, color: torchRed, alpha: 0.16 });
  g.poly(pts).fill({ color: torchRed, alpha: 1 });

  // Official floating circular dot positioned cleanly in the upper-right diagonal gap
  const dotBob = Math.sin(t * 4.6) * 2.4;
  const dotR = (rOut - rIn) * 0.56;
  const dotX = cx + rOut * 0.36;
  const dotY = cy - rOut * 0.9 + dotBob;
  g.circle(dotX, dotY, dotR * 1.45).fill({ color: flameOrange, alpha: 0.2 });
  g.circle(dotX, dotY, dotR).fill({ color: torchRed, alpha: 1 });
}

/**
 * 8. AI: TENSORFLOW — Official isometric 3D orange-gold "T + F" interlocking
 * sculpture levitating smoothly with glowing tensor data cubes flowing along facets.
 */
function drawAiTensorFlow({ g, w, h, t }: SceneFrameCtx): void {
  const cx = w * 0.5;
  const cy = h * 0.52 + Math.sin(t * 2.4) * 5;
  const s = Math.min(h * 0.085, 18);

  // Isometric basis vectors (30 degrees)
  const ix = s * 0.866;
  const iy = s * 0.5;
  const iz = s;

  const iso = (x: number, y: number, z: number): [number, number] => [
    cx + (x - y) * ix,
    cy + (x + y) * iy - z * iz,
  ];

  // Draw an isometric unit voxel/prism at grid coords (x, y, z)
  const drawIsoBox = (
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    glow = 0,
  ) => {
    const topCol = glow > 0.5 ? 0xffd54f : 0xffa800;
    const leftCol = glow > 0.5 ? 0xff9800 : 0xff6f00;
    const rightCol = glow > 0.5 ? 0xf57c00 : 0xd84315;

    // Top face (z + dz)
    const [t0x, t0y] = iso(x, y, z + dz);
    const [t1x, t1y] = iso(x + dx, y, z + dz);
    const [t2x, t2y] = iso(x + dx, y + dy, z + dz);
    const [t3x, t3y] = iso(x, y + dy, z + dz);
    g.poly([t0x, t0y, t1x, t1y, t2x, t2y, t3x, t3y])
      .fill({ color: topCol, alpha: 1 })
      .stroke({ width: 0.8, color: 0xffe082, alpha: 0.45 });

    // Left-front face (y + dy)
    const [l0x, l0y] = iso(x, y + dy, z + dz);
    const [l1x, l1y] = iso(x + dx, y + dy, z + dz);
    const [l2x, l2y] = iso(x + dx, y + dy, z);
    const [l3x, l3y] = iso(x, y + dy, z);
    g.poly([l0x, l0y, l1x, l1y, l2x, l2y, l3x, l3y]).fill({ color: leftCol, alpha: 1 });

    // Right-front face (x + dx)
    const [r0x, r0y] = iso(x + dx, y, z + dz);
    const [r1x, r1y] = iso(x + dx, y + dy, z + dz);
    const [r2x, r2y] = iso(x + dx, y + dy, z);
    const [r3x, r3y] = iso(x + dx, y, z);
    g.poly([r0x, r0y, r1x, r1y, r2x, r2y, r3x, r3y]).fill({ color: rightCol, alpha: 1 });
  };

  // Official TensorFlow isometric "T" (left wing) + "F" (right wing) built from crisp isometric blocks
  const wave = (phase: number) => (Math.sin(t * 4.2 - phase) > 0.65 ? 1 : 0);

  // Center spine rising from z=-2.2 to z=+2.2
  drawIsoBox(-0.5, -0.5, -2.2, 1, 1, 1.4, wave(2.4));
  drawIsoBox(-0.5, -0.5, -0.8, 1, 1, 1.6, wave(1.6));
  drawIsoBox(-0.5, -0.5, 0.8, 1, 1, 1.5, wave(0.6));

  // Left T-arm extending along +y (bottom-left visual direction)
  drawIsoBox(-0.5, 0.5, 1.3, 1, 2.2, 1.0, wave(0.0));

  // Right F-top bar extending along +x (bottom-right visual direction)
  drawIsoBox(0.5, -0.5, 1.3, 2.3, 1, 1.0, wave(0.2));

  // Right F-middle stub extending along +x
  drawIsoBox(0.5, -0.5, -0.2, 1.5, 1, 0.9, wave(1.2));

  // Orbiting glowing tensor spark dots flowing through the sculpture
  for (let i = 0; i < 4; i++) {
    const u = (((t * 0.8 + i * 0.25) % 1) + 1) % 1;
    const [px, py] = iso(0.5 + u * 2.5, -0.5, 1.8 - u * 3.2);
    g.circle(px, py, 3.2).fill({ color: 0xfff59d, alpha: Math.sin(u * Math.PI) });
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
 * 10. AI: DIFFUSERS — Hugging Face / Diffusers denoising cycle: Gaussian noise
 * particles swirl and converge step-by-step into the glowing golden Hugging Face
 * smiley emblem (with rosy cheeks & hugging hands) before diffusing again.
 */
function drawAiDiffusers({ g, w, h, t }: SceneFrameCtx): void {
  const cx = w * 0.5;
  const cy = h * 0.53;
  const r = Math.min(h * 0.28, 52);

  // Smooth denoising progress: 0 = crisp denoised HF logo (held clearly!), 1 = noisy latent cloud
  const cycle = Math.sin(t * 1.5 + 1.1);
  const noise = Math.max(0, Math.min(1, (-cycle + 0.15) * 0.85)); // stays mostly denoised & recognizable!
  const clarity = 1 - noise;

  // Swirling Gaussian latent noise cloud around & converging into the emblem
  const pCount = 44;
  const palette = [0xffd21e, 0xff9d00, 0x39ff14, 0x7834ff, 0x24e5ff];
  for (let i = 0; i < pCount; i++) {
    const a0 = (i / pCount) * Math.PI * 2;
    const rad = r * (0.25 + (((i * 37) % 100) / 100) * 0.85);
    const targetX = cx + Math.cos(a0) * rad;
    const targetY = cy + Math.sin(a0) * rad;
    const swirlA = a0 + noise * 3.4 + t * 0.6;
    const spread = noise * (95 + (i % 5) * 18);
    const px = targetX + Math.cos(swirlA) * spread;
    const py = targetY + Math.sin(swirlA) * spread * 0.65;
    const alpha = 0.25 + noise * 0.72;
    g.rect(px - 2.2, py - 2.2, 4.4, 4.4).fill({
      color: palette[i % palette.length]!,
      alpha,
    });
  }

  // Crisp glowing Hugging Face golden emblem emerging cleanly as denoising converges
  if (clarity > 0.08) {
    // Golden face circle
    g.circle(cx, cy, r)
      .fill({ color: 0xffd21e, alpha: clarity })
      .stroke({ width: 2.2, color: 0xd98a00, alpha: clarity });

    // Rosy cheeks
    for (const side of [-1, 1]) {
      g.ellipse(cx + side * r * 0.52, cy + r * 0.08, r * 0.17, r * 0.12).fill({
        color: 0xff7b6b,
        alpha: clarity * 0.72,
      });
    }

    // Happy curved smiling eyes (^ ^)
    for (const side of [-1, 1]) {
      const ex = cx + side * r * 0.34;
      const ey = cy - r * 0.14;
      g.moveTo(ex - r * 0.16, ey + r * 0.04)
        .lineTo(ex, ey - r * 0.14)
        .lineTo(ex + r * 0.16, ey + r * 0.04)
        .stroke({ width: 3.4, color: 0x261a08, alpha: clarity, cap: "round", join: "round" });
    }

    // Big cheerful open smile
    const smilePts: number[] = [cx - r * 0.36, cy + r * 0.12];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI;
      smilePts.push(cx - Math.cos(a) * r * 0.36, cy + r * 0.12 + Math.sin(a) * r * 0.36);
    }
    g.poly(smilePts).fill({ color: 0x3b220a, alpha: clarity });
    // Little red tongue inside smile
    g.ellipse(cx, cy + r * 0.36, r * 0.16, r * 0.09).fill({ color: 0xff4d6d, alpha: clarity });

    // Iconic two open hugging hands flanking the lower cheeks
    const handWave = Math.sin(t * 5) * 3;
    for (const side of [-1, 1]) {
      const hx = cx + side * r * 0.78;
      const hy = cy + r * 0.44 + handWave * side;
      g.circle(hx, hy, r * 0.24)
        .fill({ color: 0xffbf00, alpha: clarity })
        .stroke({ width: 1.6, color: 0xb36b00, alpha: clarity });
      // Cute fanned fingers
      for (let f = -1; f <= 1; f++) {
        g.circle(hx + side * (f * 4 + 4), hy - r * 0.24 + Math.abs(f) * 3, r * 0.09).fill({
          color: 0xffd21e,
          alpha: clarity,
        });
      }
    }
  }
}

export const ECOSYSTEM_SCENE_DRAWERS: Record<string, (ctx: SceneFrameCtx) => void> = {
  "docker-whale": drawDockerWhale,
  "linux-tux": (ctx) => drawTuxMascot(ctx, false),
  "linux-tux-builder": (ctx) => drawTuxMascot(ctx, true),
  "matlab-membrane": drawMatlabMembrane,
  "solana-pulse": drawSolanaPulse,
  "aosp-cogs": drawAospCogs,
  "ai-pytorch": drawAiPyTorch,
  "ai-tensorflow": drawAiTensorFlow,
  "ai-sklearn": drawAiSklearn,
  "ai-diffusers": drawAiDiffusers,
};
