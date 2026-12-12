import { FillGradient, type Graphics } from "pixi.js";

export interface SceneFrameCtx {
  g: Graphics;
  w: number;
  h: number;
  t: number;
  dt: number;
}

// Cached GPU gradients for the official Kotlin diagonal brand spectrum
// Upper jaw transitions magenta -> fiery coral-orange; lower jaw transitions vivid purple -> magenta
let kotlinUpperGrad: FillGradient | undefined;
let kotlinLowerGrad: FillGradient | undefined;
function getKotlinGradients(): { upper: FillGradient; lower: FillGradient } {
  if (!kotlinUpperGrad) {
    kotlinUpperGrad = new FillGradient({
      type: "linear",
      start: { x: 0, y: 1 },
      end: { x: 1, y: 0 },
      colorStops: [
        { offset: 0, color: "#9C3CFF" },
        { offset: 0.45, color: "#D426C8" },
        { offset: 0.8, color: "#EE4D5B" },
        { offset: 1, color: "#FF6B00" },
      ],
      textureSpace: "local",
    });
  }
  if (!kotlinLowerGrad) {
    kotlinLowerGrad = new FillGradient({
      type: "linear",
      start: { x: 0, y: 1 },
      end: { x: 1, y: 0 },
      colorStops: [
        { offset: 0, color: "#7F52FF" },
        { offset: 0.55, color: "#A732EE" },
        { offset: 1, color: "#D922C9" },
      ],
      textureSpace: "local",
    });
  }
  return { upper: kotlinUpperGrad, lower: kotlinLowerGrad };
}

/**
 * 1. PYTHON — Cartoony blue/gold Python snake moving genuinely HEAD-FIRST along
 * a winding figure-eight curve (each segment traces the exact path the head just
 * carved at uniform arc-length spacing), with big cartoon eyes, rosy cheeks,
 * playful spots, and a flicking forked tongue.
 */
function drawPythonSlither({ g, w, h, t }: SceneFrameCtx): void {
  const cx = w * 0.5;
  const cy = h * 0.52;
  const rx = Math.min(w * 0.37, 250);
  const ry = Math.min(h * 0.31, 74);

  // Smooth closed serpentine path in 2D space (figure-8 with subtle organic bend)
  const curvePt = (s: number): { x: number; y: number; dx: number; dy: number } => {
    const x = cx + Math.sin(s) * rx;
    const y = cy + Math.sin(2 * s) * ry * 0.82 + Math.cos(s) * ry * 0.14;
    const dx = Math.cos(s) * rx;
    const dy = 2 * Math.cos(2 * s) * ry * 0.82 - Math.sin(s) * ry * 0.14;
    return { x, y, dx, dy };
  };

  // Faint dotted trail hint showing the track
  for (let i = 0; i < 40; i++) {
    const p = curvePt((i / 40) * Math.PI * 2);
    g.circle(p.x, p.y, 1.3).fill({ color: 0x3776ab, alpha: 0.22 });
  }

  // Advance head forward along the curve (start right through a dynamic S-bend on frame 0!)
  const headS = 2.05 + t * 0.85;
  const segCount = 54;
  const segSpacingPx = Math.min(w * 0.0115, 8.2);

  // Walk backwards from headS by exact arc-length steps so the body follows the head's trail!
  const pts: Array<{ x: number; y: number; r: number; angle: number }> = [];
  let s = headS;
  for (let i = 0; i < segCount; i++) {
    const c = curvePt(s);
    const speed = Math.max(12, Math.hypot(c.dx, c.dy));
    const angle = Math.atan2(c.dy, c.dx);
    const frac = i / (segCount - 1);

    // Chubby cartoony body taper (thick plump torso -> cute tapered tail)
    const r =
      i === 0 ? 16 : i < 4 ? 12.2 + i * 0.7 : Math.max(3.6, (1 - Math.pow(frac, 1.55)) * 15.2);

    pts.push({ x: c.x, y: c.y, r, angle });
    s -= segSpacingPx / speed;
  }

  // Subtle drop shadow under the cartoon snake
  for (let i = segCount - 1; i >= 0; i -= 2) {
    const p = pts[i]!;
    g.circle(p.x, p.y + 9, p.r * 0.88).fill({ color: 0x000000, alpha: 0.28 });
  }

  // Bold cartoon dark outline pass (tail to head)
  for (let i = segCount - 1; i >= 1; i--) {
    const p = pts[i]!;
    g.circle(p.x, p.y, p.r + 2.4).fill({ color: 0x09111f, alpha: 1 });
  }

  // Vibrant cartoony Python body fill pass (Python blue front half + Python gold back half)
  for (let i = segCount - 1; i >= 1; i--) {
    const p = pts[i]!;
    const isGold = i >= Math.floor(segCount * 0.48);
    const mainColor = isGold ? 0xffd43b : 0x3776ab;
    const bellyColor = isGold ? 0xfff3a6 : 0x62a8e5;
    const spotColor = isGold ? 0xd99b08 : 0x22517a;

    g.circle(p.x, p.y, p.r).fill({ color: mainColor, alpha: 1 });

    // Soft cartoon specular highlight along upper curve
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    g.circle(p.x - nx * (p.r * 0.28), p.y - ny * (p.r * 0.28), p.r * 0.45).fill({
      color: bellyColor,
      alpha: 0.42,
    });

    // Cute cartoony dorsal oval spots every few segments
    if (i % 5 === 2 && p.r > 6) {
      g.circle(p.x + nx * (p.r * 0.2), p.y + ny * (p.r * 0.2), p.r * 0.34).fill({
        color: spotColor,
        alpha: 0.6,
      });
    }
  }

  // Chubby cartoony Python head oriented along exact travel direction
  const head = pts[0]!;
  const ca = Math.cos(head.angle);
  const sa = Math.sin(head.angle);
  const nx = -sa;
  const ny = ca;

  // Flicking forked cartoon tongue
  const tonguePulse = Math.sin(t * 8.5);
  if (tonguePulse > -0.1) {
    const ext = 10 + Math.max(0, tonguePulse) * 14;
    const wag = Math.sin(t * 24) * 3.5;
    const bx = head.x + ca * 17;
    const by = head.y + sa * 17;
    const mx = head.x + ca * (17 + ext * 0.6) + nx * wag * 0.5;
    const my = head.y + sa * (17 + ext * 0.6) + ny * wag * 0.5;
    const t1x = head.x + ca * (17 + ext) + nx * (5 + wag);
    const t1y = head.y + sa * (17 + ext) + ny * (5 + wag);
    const t2x = head.x + ca * (17 + ext) + nx * (-5 + wag);
    const t2y = head.y + sa * (17 + ext) + ny * (-5 + wag);

    g.moveTo(bx, by)
      .lineTo(mx, my)
      .lineTo(t1x, t1y)
      .moveTo(mx, my)
      .lineTo(t2x, t2y)
      .stroke({ width: 2.2, color: 0xff3b52, cap: "round", join: "round" });
  }

  // Rounded bulbous cartoon head + snout (drawn as 2 overlapping circles with bold outline)
  const snoutX = head.x + ca * 9;
  const snoutY = head.y + sa * 9;
  g.circle(head.x, head.y, 18.2).fill({ color: 0x09111f, alpha: 1 });
  g.circle(snoutX, snoutY, 13.8).fill({ color: 0x09111f, alpha: 1 });

  g.circle(head.x, head.y, 15.8).fill({ color: 0x3776ab, alpha: 1 });
  g.circle(snoutX, snoutY, 11.4).fill({ color: 0x3776ab, alpha: 1 });

  // Soft gold cartoon chin highlight + cheeky rosy cheeks
  g.circle(snoutX + ca * 2, snoutY + sa * 2, 6.2).fill({ color: 0x5ca6e6, alpha: 0.45 });
  for (const side of [-1, 1]) {
    g.circle(head.x + ca * 6 + nx * 11 * side, head.y + sa * 6 + ny * 11 * side, 3.4).fill({
      color: 0xff7fa2,
      alpha: 0.65,
    });
  }

  // Tiny cute nostrils on snout tip
  for (const side of [-1, 1]) {
    g.circle(snoutX + ca * 6 + nx * 3.6 * side, snoutY + sa * 6 + ny * 3.6 * side, 1.3).fill({
      color: 0x0b1626,
      alpha: 0.9,
    });
  }

  // Big expressive cartoon googly eyes looking forward along the path!
  for (const side of [-1, 1]) {
    const ex = head.x + ca * 3 + nx * 8.2 * side;
    const ey = head.y + sa * 3 + ny * 8.2 * side;
    g.circle(ex, ey, 6.2)
      .fill({ color: 0xffffff, alpha: 1 })
      .stroke({ width: 1.8, color: 0x09111f, alpha: 1 });
    // Dark pupil looking slightly forward
    const px = ex + ca * 2.1;
    const py = ey + sa * 2.1;
    g.circle(px, py, 3.1).fill({ color: 0x09111f, alpha: 1 });
    // Bright cartoon catchlight sparkle
    g.circle(px - 1.1, py - 1.2, 1.25).fill({ color: 0xffffff, alpha: 1 });
  }
}

/**
 * 2. KOTLIN — Gradient-accurate Kotlin emblem (NO eye!) whose upper & lower
 * halves hinge open and chomp directly onto a fleeing green Android Bugdroid
 * with exact jaw-to-droid collision before bursting it into pixel crumbs.
 */
function drawKotlinMunch({ g, w, h, t }: SceneFrameCtx): void {
  const cy = h * 0.54;
  const cycleLen = 3.2;
  const cycleT = (t % cycleLen) / cycleLen;
  const size = Math.min(h * 0.28, 52);

  // Subtle tracking line
  g.moveTo(w * 0.06, cy + size + 10)
    .lineTo(w * 0.94, cy + size + 10)
    .stroke({ width: 1, color: 0x7f52ff, alpha: 0.3 });

  // Exact collision choreography:
  // 0.00 -> 0.58: Kotlin chases Android; Kotlin moves faster so its open mouth overtakes droidX at 0.58!
  // 0.58 -> 0.68: Jaws SNAP SHUT directly over droidX (real contact!)
  // 0.68 -> 1.00: Green pixel crumbs explode from the closed jaw seam while Kotlin glides slightly forward
  const chaseT = Math.min(1, cycleT / 0.58);
  const kotlinX =
    cycleT < 0.68
      ? w * 0.18 + Math.min(1, cycleT / 0.62) * (w * 0.38)
      : w * 0.56 + ((cycleT - 0.68) / 0.32) * (w * 0.06);

  // Kotlin's mouth center (where upper & lower jaws meet when biting) is at kotlinX + size * 0.55
  const impactMouthX = w * 0.56 + size * 0.55;
  // Android starts ahead and gets caught right at impactMouthX at cycleT = 0.58!
  const droidStartX = Math.min(w * 0.84, impactMouthX - w * 0.13);
  const droidX = droidStartX + chaseT * (impactMouthX - droidStartX);
  const droidHop = Math.abs(Math.sin(t * 14)) * 6;
  const droidY = cy + 4 - droidHop;

  // Compute exact jaw opening angle:
  // - Rhythmic eager chomps during chase, opening WIDE right before contact (0.48..0.58)
  // - Snapping SHUT cleanly over 0.58..0.66 right onto the Android bot!
  let jawOpen: number;
  if (cycleT < 0.46) {
    jawOpen = 0.1 + Math.abs(Math.sin(t * 7.2)) * 0.32;
  } else if (cycleT < 0.58) {
    const prep = (cycleT - 0.46) / 0.12;
    jawOpen = 0.25 + prep * 0.3; // Opens wide to engulf the droid
  } else if (cycleT < 0.66) {
    const snap = (cycleT - 0.58) / 0.08;
    jawOpen = Math.max(0.02, 0.55 * (1 - snap * snap)); // Fast snap shut!
  } else {
    // Satisfied chewing wiggle after eating
    jawOpen = 0.03 + Math.abs(Math.sin((cycleT - 0.66) * 26)) * 0.08;
  }

  const consumed = cycleT >= 0.64;

  // Draw fleeing Android Bugdroid right inside the open mouth until jaws snap shut at 0.64!
  if (!consumed) {
    // Slight squash during the 0.58..0.64 crunch frames
    const crunch = cycleT > 0.58 ? (cycleT - 0.58) / 0.06 : 0;
    const scale = 1 - crunch * 0.38;
    drawAndroidBot(g, droidX, droidY, scale, t);

    // Panic sweat drops while fleeing
    if (crunch === 0) {
      const sweatY = droidY - 32 - Math.sin(t * 18) * 3;
      g.circle(droidX + 18, sweatY, 2.3).fill({ color: 0x24e5ff, alpha: 0.85 });
      g.circle(droidX + 23, sweatY + 5, 1.6).fill({ color: 0x24e5ff, alpha: 0.65 });
    }
  } else {
    // Green Android pixel crumbs & sparks bursting directly out of the closed jaw contact point!
    const burst = (cycleT - 0.64) / 0.36;
    const biteX = kotlinX + size * 0.62;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.25;
      const dist = 6 + burst * (58 + (i % 4) * 16);
      const px = biteX + Math.cos(a) * dist;
      const py = cy + Math.sin(a) * dist + burst * burst * 28;
      const ps = Math.max(1.5, (1 - burst) * 6.5);
      g.rect(px - ps * 0.5, py - ps * 0.5, ps, ps).fill({
        color: i % 4 === 0 ? 0xffffff : 0x3ddc84,
        alpha: Math.max(0, 1 - burst * 1.05),
      });
    }
  }

  // Draw authentic gradient Kotlin emblem (pivoted cleanly at left-center hinge, ZERO eye!)
  const pivotX = kotlinX - size * 0.45;
  const pivotY = cy;
  const { upper: upperGrad, lower: lowerGrad } = getKotlinGradients();

  const rotPt = (lx: number, ly: number, ang: number): [number, number] => {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    return [pivotX + lx * c - ly * s, pivotY + lx * s + ly * c];
  };

  // Authentic Kotlin shape split cleanly along its diagonal mouth crease into upper & lower hinged halves:
  // Closed Kotlin square spans x=[0, 2*size], y=[-size, +size] with right V-notch at (size, 0).
  const uAng = -jawOpen;
  const [uTLx, uTLy] = rotPt(0, -size, uAng);
  const [uTRx, uTRy] = rotPt(size * 1.9, -size, uAng);
  const [uMidX, uMidY] = rotPt(size * 0.95, 0, uAng);
  const [uLeftX, uLeftY] = rotPt(0, 0, uAng);

  g.poly([uTLx, uTLy, uTRx, uTRy, uMidX, uMidY, uLeftX, uLeftY]).fill(upperGrad);

  const lAng = jawOpen * 0.92;
  const [lLeftX, lLeftY] = rotPt(0, 0, lAng);
  const [lMidX, lMidY] = rotPt(size * 0.95, 0, lAng);
  const [lBRx, lBRy] = rotPt(size * 1.9, size, lAng);
  const [lBLx, lBLy] = rotPt(0, size, lAng);

  g.poly([lLeftX, lLeftY, lMidX, lMidY, lBRx, lBRy, lBLx, lBLy]).fill(lowerGrad);
}

export function drawAndroidBot(g: Graphics, x: number, y: number, s: number, t: number): void {
  const green = 0x3ddc84;
  // Antennae
  g.moveTo(x - 7 * s, y - 16 * s)
    .lineTo(x - 13 * s, y - 25 * s)
    .moveTo(x + 7 * s, y - 16 * s)
    .lineTo(x + 13 * s, y - 25 * s)
    .stroke({ width: 2.2 * s, color: green, alpha: 1 });

  // Domed head
  g.roundRect(x - 15 * s, y - 18 * s, 30 * s, 16 * s, 12 * s).fill({ color: green, alpha: 1 });
  g.rect(x - 15 * s, y - 8 * s, 30 * s, 6 * s).fill({ color: green, alpha: 1 });

  // Eyes
  g.circle(x - 6 * s, y - 9 * s, 2.6 * s).fill({ color: 0x050507, alpha: 1 });
  g.circle(x + 6 * s, y - 9 * s, 2.6 * s).fill({ color: 0x050507, alpha: 1 });

  // Body
  g.roundRect(x - 15 * s, y, 30 * s, 24 * s, 4 * s).fill({ color: green, alpha: 1 });

  // Flailing arms & running legs
  const armWave = Math.sin(t * 24) * 5 * s;
  g.roundRect(x - 22 * s, y + 1 * s - armWave, 5 * s, 16 * s, 2.5 * s).fill({
    color: green,
    alpha: 0.95,
  });
  g.roundRect(x + 17 * s, y + 1 * s + armWave, 5 * s, 16 * s, 2.5 * s).fill({
    color: green,
    alpha: 0.95,
  });

  const legStride = Math.sin(t * 24) * 4 * s;
  g.roundRect(x - 10 * s, y + 23 * s + legStride, 6 * s, 10 * s, 2.5 * s).fill({
    color: green,
    alpha: 0.95,
  });
  g.roundRect(x + 4 * s, y + 23 * s - legStride, 6 * s, 10 * s, 2.5 * s).fill({
    color: green,
    alpha: 0.95,
  });
}

/**
 * 3. C / C++ — Heavy industrial retro steel foundry pumping layered billowing
 * smoke clouds, flickering molten furnace vents, spinning cogs, and memory-block conveyor.
 */
function drawCppFactory({ g, w, h, t }: SceneFrameCtx): void {
  const groundY = h * 0.84;
  const cx = w * 0.5;
  const fw = Math.min(w * 0.62, 330);
  const left = cx - fw * 0.5;

  // Ground foundation rail
  g.rect(0, groundY, w, h - groundY).fill({ color: 0x09080d, alpha: 0.95 });
  g.moveTo(0, groundY).lineTo(w, groundY).stroke({ width: 2, color: 0xff6a00, alpha: 0.75 });

  // 3 Tall Smokestacks pumping layered rising smoke plumes
  const stacks = [
    { x: left + fw * 0.16, topY: groundY - 122, w: 20, phase: 0.0 },
    { x: left + fw * 0.36, topY: groundY - 138, w: 22, phase: 2.1 },
    { x: left + fw * 0.78, topY: groundY - 116, w: 18, phase: 4.3 },
  ];

  // Rising smoke clouds behind & above the stacks
  for (const st of stacks) {
    const puffCount = 9;
    for (let i = 0; i < puffCount; i++) {
      const life = (((t * 0.55 + st.phase + i / puffCount) % 1) + 1) % 1;
      const px = st.x + st.w * 0.5 + life * 88 + Math.sin(life * 6 + st.phase) * 9;
      const py = st.topY - 6 - life * 82;
      const pr = 7 + life * 24;
      const alpha = Math.sin(life * Math.PI) * 0.42;

      g.circle(px, py, pr).fill({ color: 0x3b3648, alpha });
      if (life < 0.35) {
        g.circle(px - 2, py + 3, pr * 0.55).fill({
          color: 0xff6a00,
          alpha: (1 - life / 0.35) * 0.32,
        });
      }
    }

    // Floating furnace ember sparks
    for (let e = 0; e < 3; e++) {
      const el = (((t * 0.9 + st.phase * 1.7 + e * 0.33) % 1) + 1) % 1;
      const ex = st.x + st.w * 0.5 + el * 65 + Math.sin(el * 12 + e) * 10;
      const ey = st.topY - 4 - el * 65;
      g.rect(ex, ey, 2.5, 2.5).fill({ color: 0xffbe2e, alpha: (1 - el) * 0.9 });
    }

    // Smokestack tower with hazard stripe collar
    g.poly([
      st.x - 3,
      groundY - 40,
      st.x,
      st.topY,
      st.x + st.w,
      st.topY,
      st.x + st.w + 3,
      groundY - 40,
    ])
      .fill({ color: 0x1c1a26, alpha: 1 })
      .stroke({ width: 1.4, color: 0x524c66, alpha: 0.95 });

    g.rect(st.x, st.topY + 8, st.w, 6).fill({ color: 0xff6a00, alpha: 0.9 });
    g.rect(st.x - 2, st.topY - 3, st.w + 4, 4).fill({ color: 0x3a354a, alpha: 1 });
  }

  // Sawtooth industrial roof & main steel hall
  const hallTop = groundY - 72;
  const teeth = 4;
  const toothW = (fw * 0.72) / teeth;
  const roofPts: number[] = [left, groundY, left, hallTop];
  for (let i = 0; i < teeth; i++) {
    const tx = left + i * toothW;
    roofPts.push(tx + toothW * 0.75, hallTop - 22, tx + toothW, hallTop);
  }
  roofPts.push(left + fw, hallTop - 10, left + fw, groundY);
  g.poly(roofPts)
    .fill({ color: 0x15131f, alpha: 1 })
    .stroke({ width: 1.6, color: 0x625a75, alpha: 0.95 });

  // Flickering molten blast-furnace windows
  const heatFlicker = 0.72 + Math.sin(t * 15) * 0.16 + Math.cos(t * 27) * 0.1;
  for (let i = 0; i < 5; i++) {
    const wx = left + 18 + i * 44;
    const wy = groundY - 54;
    g.rect(wx, wy, 26, 20)
      .fill({ color: 0xff6a00, alpha: heatFlicker })
      .stroke({ width: 1.2, color: 0x2b2638, alpha: 1 });
    g.rect(wx + 4, wy + 5, 18, 10).fill({ color: 0xffdf73, alpha: heatFlicker * 0.7 });
  }

  // Spinning external flywheel cog on right turbine bay
  const gearX = left + fw - 38;
  const gearY = groundY - 40;
  const gearR = 20;
  const gearRot = t * 1.9;
  for (let k = 0; k < 8; k++) {
    const a = gearRot + (k / 8) * Math.PI * 2;
    const gx = gearX + Math.cos(a) * gearR;
    const gy = gearY + Math.sin(a) * gearR;
    g.circle(gx, gy, 4.2).fill({ color: 0xb58946, alpha: 0.95 });
  }
  g.circle(gearX, gearY, gearR - 2)
    .fill({ color: 0x262233, alpha: 1 })
    .stroke({ width: 2.2, color: 0xffbe2e, alpha: 0.85 });
  g.circle(gearX, gearY, 6).fill({ color: 0xff6a00, alpha: 0.9 });

  // Conveyor belt rolling memory-slab ingots across lower loading bay
  const beltY = groundY - 14;
  g.rect(left - 24, beltY, fw + 48, 8)
    .fill({ color: 0x0d0c14, alpha: 1 })
    .stroke({ width: 1.2, color: 0x4b445e, alpha: 0.9 });

  const ingotSpan = fw + 48;
  for (let i = 0; i < 6; i++) {
    const ix = left - 24 + ((((t * 48 + (i * ingotSpan) / 6) % ingotSpan) + ingotSpan) % ingotSpan);
    g.rect(ix - 9, beltY - 10, 18, 10)
      .fill({ color: 0x39ff14, alpha: 0.85 })
      .stroke({ width: 1, color: 0x062409, alpha: 1 });
  }
}

/**
 * 4. RUST — Metallic rust-brown 80s wedge supercar tearing down a retro
 * perspective grid highway with spinning rims, headlight cones, and flame jets.
 */
function drawRustSupercar({ g, w, h, t }: SceneFrameCtx): void {
  const horizonY = h * 0.44;
  const roadY = h * 0.78;

  g.moveTo(0, horizonY).lineTo(w, horizonY).stroke({ width: 1.4, color: 0xb7410e, alpha: 0.7 });

  const vpX = w * 0.78;
  for (let i = -5; i <= 5; i++) {
    const bx = vpX + i * (w * 0.18);
    g.moveTo(vpX, horizonY).lineTo(bx, h).stroke({ width: 1, color: 0xb7410e, alpha: 0.28 });
  }

  for (let i = 0; i < 7; i++) {
    const frac = (((t * 1.4 + i / 7) % 1) + 1) % 1;
    const ly = horizonY + Math.pow(frac, 1.9) * (h - horizonY);
    g.moveTo(0, ly)
      .lineTo(w, ly)
      .stroke({ width: 1 + frac * 1.2, color: 0xff6a00, alpha: 0.16 + frac * 0.25 });
  }

  for (let i = 0; i < 6; i++) {
    const sFrac = (((t * 2.8 + i * 0.19) % 1) + 1) % 1;
    const sx = w * (1 - sFrac);
    const sy = h * (0.14 + (i % 4) * 0.12);
    g.moveTo(sx, sy)
      .lineTo(sx + 46 + (i % 3) * 18, sy)
      .stroke({
        width: 1.1,
        color: 0xffbe2e,
        alpha: 0.32,
      });
  }

  const bob = Math.sin(t * 36) * 1.1;
  const cx = w * 0.48 + Math.sin(t * 2.1) * 14;
  const cy = roadY - 22 + bob;

  g.ellipse(cx, roadY + 4, 114, 10).fill({ color: 0x000000, alpha: 0.65 });

  g.poly([cx + 102, cy + 2, cx + 255, cy - 16, cx + 255, cy + 28, cx + 102, cy + 12]).fill({
    color: 0xffbe2e,
    alpha: 0.14,
  });

  const flameLen = 28 + Math.sin(t * 48) * 12 + Math.cos(t * 71) * 8;
  g.poly([cx - 102, cy + 5, cx - 102 - flameLen, cy + 10, cx - 102, cy + 16]).fill({
    color: 0xff5a00,
    alpha: 0.88,
  });
  g.poly([cx - 102, cy + 7, cx - 102 - flameLen * 0.58, cy + 10, cx - 102, cy + 14]).fill({
    color: 0xfff0b3,
    alpha: 0.95,
  });

  g.poly([cx - 108, cy - 24, cx - 86, cy - 24, cx - 82, cy - 18, cx - 106, cy - 18])
    .fill({ color: 0x8a2c07, alpha: 1 })
    .stroke({ width: 1.2, color: 0xe86a2c, alpha: 0.9 });
  g.rect(cx - 96, cy - 18, 6, 12).fill({ color: 0x5c1d05, alpha: 1 });

  g.poly([
    cx - 102,
    cy + 15,
    cx - 104,
    cy - 6,
    cx - 64,
    cy - 14,
    cx - 26,
    cy - 36,
    cx + 16,
    cy - 34,
    cx + 68,
    cy - 10,
    cx + 108,
    cy + 2,
    cx + 104,
    cy + 16,
  ])
    .fill({ color: 0xb7410e, alpha: 1 })
    .stroke({ width: 1.6, color: 0xf0854a, alpha: 0.95 });

  g.poly([cx - 100, cy + 6, cx + 104, cy + 8, cx + 104, cy + 16, cx - 100, cy + 16]).fill({
    color: 0x6e2306,
    alpha: 0.96,
  });

  g.moveTo(cx - 94, cy - 3)
    .lineTo(cx - 24, cy - 12)
    .lineTo(cx + 98, cy + 4)
    .stroke({ width: 1.8, color: 0xffaa6e, alpha: 0.72 });

  g.poly([cx - 22, cy - 31, cx + 14, cy - 30, cx + 50, cy - 12, cx - 28, cy - 12])
    .fill({ color: 0x111524, alpha: 0.96 })
    .stroke({ width: 1.1, color: 0x24e5ff, alpha: 0.5 });

  g.rect(cx - 104, cy - 4, 6, 6).fill({ color: 0xff1e27, alpha: 1 });
  g.rect(cx + 96, cy + 1, 9, 5).fill({ color: 0xfff2a6, alpha: 1 });

  for (const wx of [cx - 64, cx + 66]) {
    const wy = cy + 16;
    const wr = 18;
    g.circle(wx, wy, wr + 3).fill({ color: 0x050507, alpha: 1 });
    g.circle(wx, wy, wr)
      .fill({ color: 0x17151f, alpha: 1 })
      .stroke({ width: 2, color: 0x3b354a, alpha: 0.9 });
    g.circle(wx, wy, wr * 0.62)
      .fill({ color: 0x262133, alpha: 1 })
      .stroke({ width: 1.5, color: 0xd47644, alpha: 0.95 });
    for (let s = 0; s < 5; s++) {
      const a = t * 18 + (s / 5) * Math.PI * 2;
      g.moveTo(wx, wy)
        .lineTo(wx + Math.cos(a) * (wr * 0.58), wy + Math.sin(a) * (wr * 0.58))
        .stroke({ width: 1.6, color: 0xffbe2e, alpha: 0.9 });
    }
    g.circle(wx, wy, 3).fill({ color: 0xff6a00, alpha: 1 });
  }
}

/**
 * 5. NIM — Minimal official 2-piece curved golden Nim crown logo
 * (5-spike gold upper crescent + pale-yellow single-peak lower bowl, zero jewels)
 * levitating smoothly with radiant rays, pedestal halo, and orbiting star glints.
 */
function drawNimCrown({ g, w, h, t }: SceneFrameCtx): void {
  const cx = w * 0.5;
  const cy = h * 0.5 + Math.sin(t * 2.5) * 7;
  const s = Math.min(h * 0.34, 62);

  // Subtle radiant light rays behind crown
  for (let i = 0; i < 12; i++) {
    const a = t * 0.32 + (i / 12) * Math.PI * 2;
    const r0 = s * 0.5;
    const r1 = s * (1.42 + (i % 2) * 0.3);
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
      .lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
      .stroke({ width: 1.3, color: 0xffe953, alpha: 0.14 });
  }

  // Minimal rotating golden pedestal halo beneath
  const ringY = h * 0.8;
  g.ellipse(cx, ringY, s * 1.18, s * 0.21).stroke({ width: 1.4, color: 0xf3d400, alpha: 0.42 });
  g.ellipse(cx, ringY, s * 0.78, s * 0.14).stroke({ width: 1, color: 0xff6a00, alpha: 0.45 });

  // Official minimal Nim Crown — Part 1: Upper curved 5-point gold crescent (#f3d400)
  // Smooth concave elliptical inner curve sampled cleanly so it matches the exact Nim mark
  const upperPts: number[] = [
    cx - s * 1.12,
    cy - s * 0.3, // far-left swept tip
    cx - s * 0.84,
    cy - s * 0.28,
    cx - s * 0.64,
    cy - s * 0.62, // mid-left spike
    cx - s * 0.4,
    cy - s * 0.48,
    cx - s * 0.14,
    cy - s * 0.52,
    cx,
    cy - s * 0.72, // top-center spike
    cx + s * 0.14,
    cy - s * 0.52,
    cx + s * 0.4,
    cy - s * 0.48,
    cx + s * 0.64,
    cy - s * 0.62, // mid-right spike
    cx + s * 0.84,
    cy - s * 0.28,
    cx + s * 1.12,
    cy - s * 0.3, // far-right swept tip
    cx + s * 0.86,
    cy + s * 0.2,
  ];
  // Smooth upper arch of the inner hollow cutout (right to left)
  const archSteps = 14;
  for (let i = 0; i <= archSteps; i++) {
    const u = i / archSteps;
    const ang = u * Math.PI; // 0 (right) -> PI (left)
    upperPts.push(cx + Math.cos(ang) * (s * 0.76), cy + s * 0.18 - Math.sin(ang) * (s * 0.34));
  }
  upperPts.push(cx - s * 0.86, cy + s * 0.2);

  g.poly(upperPts).fill({ color: 0xf3d400, alpha: 1 });

  // Official minimal Nim Crown — Part 2: Lower pale-yellow bowl with single center peak (#fff066)
  const lowerPts: number[] = [
    cx - s * 1.0,
    cy + s * 0.04, // left horn tip
    cx - s * 0.66,
    cy + s * 0.34,
    cx - s * 0.36,
    cy + s * 0.4,
    cx,
    cy + s * 0.14, // iconic single front center peak
    cx + s * 0.36,
    cy + s * 0.4,
    cx + s * 0.66,
    cy + s * 0.34,
    cx + s * 1.0,
    cy + s * 0.04, // right horn tip
  ];
  // Smooth semicircular bottom bowl (right to left)
  const bowlSteps = 18;
  for (let i = 0; i <= bowlSteps; i++) {
    const u = i / bowlSteps;
    const ang = u * Math.PI; // 0 (right) -> PI (left)
    lowerPts.push(cx + Math.cos(ang) * (s * 0.86), cy + s * 0.22 + Math.sin(ang) * (s * 0.62));
  }

  g.poly(lowerPts).fill({ color: 0xfff066, alpha: 1 });

  // Minimal orbiting 4-point star sparkles
  for (let i = 0; i < 6; i++) {
    const a = t * 1.35 + (i / 6) * Math.PI * 2;
    const sx = cx + Math.cos(a) * (s * 1.48);
    const sy = cy + Math.sin(a) * (s * 0.64);
    const sp = 2.8 + (0.5 + 0.5 * Math.sin(t * 7 + i * 1.7)) * 4.5;
    g.moveTo(sx - sp, sy)
      .lineTo(sx + sp, sy)
      .moveTo(sx, sy - sp)
      .lineTo(sx, sy + sp)
      .stroke({ width: 1.4, color: 0xfff8c4, alpha: 0.88 });
  }
}

/**
 * 6. JAVASCRIPT / TYPESCRIPT — Iconic JS (#f7df1e) and TS (#3178c6) vector plates
 * interlocking in a retro type-checker scan chamber with a sweeping laser verifying types.
 */
function drawJsTsGlyph({ g, w, h, t }: SceneFrameCtx): void {
  const cy = h * 0.52;
  const cx = w * 0.5;
  const box = Math.min(h * 0.44, 82);
  const gap = Math.min(w * 0.22, 118);

  const jsX = cx - gap * 0.68;
  const tsX = cx + gap * 0.68;
  const jsY = cy + Math.sin(t * 2.3) * 5;
  const tsY = cy - Math.sin(t * 2.3) * 5;

  for (let i = -1; i <= 1; i++) {
    const by = cy + i * 14;
    g.moveTo(jsX + box * 0.5, by)
      .lineTo(tsX - box * 0.5, by)
      .stroke({ width: 1.4, color: 0x3178c6, alpha: 0.55 });
    const pFrac = (((t * 1.1 + (i + 1) * 0.33) % 1) + 1) % 1;
    const px = jsX + box * 0.5 + pFrac * (tsX - jsX - box);
    g.rect(px - 4, by - 2.5, 8, 5).fill({
      color: pFrac > 0.5 ? 0x39ff14 : 0xf7df1e,
      alpha: 0.95,
    });
  }

  g.rect(jsX - box * 0.5, jsY - box * 0.5, box, box)
    .fill({ color: 0xf7df1e, alpha: 0.96 })
    .stroke({ width: 2, color: 0xfff499, alpha: 0.9 });

  const u = box * 0.1;
  g.moveTo(jsX - u * 0.6, jsY - u * 0.4)
    .lineTo(jsX - u * 0.6, jsY + u * 2.6)
    .lineTo(jsX - u * 2.1, jsY + u * 3.1)
    .lineTo(jsX - u * 3.1, jsY + u * 2.2)
    .stroke({ width: u * 0.95, color: 0x0b0a0e, cap: "square", join: "miter" });
  g.moveTo(jsX + u * 3.4, jsY + u * 0.1)
    .lineTo(jsX + u * 1.3, jsY - u * 0.3)
    .lineTo(jsX + u * 0.9, jsY + u * 0.9)
    .lineTo(jsX + u * 3.2, jsY + u * 1.7)
    .lineTo(jsX + u * 3.2, jsY + u * 2.9)
    .lineTo(jsX + u * 1.0, jsY + u * 3.0)
    .stroke({ width: u * 0.95, color: 0x0b0a0e, cap: "square", join: "miter" });

  g.rect(tsX - box * 0.5, tsY - box * 0.5, box, box)
    .fill({ color: 0x3178c6, alpha: 0.96 })
    .stroke({ width: 2, color: 0x7bc2ff, alpha: 0.95 });

  g.moveTo(tsX - u * 3.4, tsY - u * 0.2)
    .lineTo(tsX - u * 0.2, tsY - u * 0.2)
    .moveTo(tsX - u * 1.8, tsY - u * 0.2)
    .lineTo(tsX - u * 1.8, tsY + u * 3.1)
    .stroke({ width: u * 0.95, color: 0xffffff, cap: "square" });
  g.moveTo(tsX + u * 3.4, tsY + u * 0.1)
    .lineTo(tsX + u * 1.3, tsY - u * 0.3)
    .lineTo(tsX + u * 0.9, tsY + u * 0.9)
    .lineTo(tsX + u * 3.2, tsY + u * 1.7)
    .lineTo(tsX + u * 3.2, tsY + u * 2.9)
    .lineTo(tsX + u * 1.0, tsY + u * 3.0)
    .stroke({ width: u * 0.95, color: 0xffffff, cap: "square", join: "miter" });

  const scanY = tsY - box * 0.5 + (Math.sin(t * 2.8) + 1) * 0.5 * box;
  g.moveTo(tsX - box * 0.58, scanY)
    .lineTo(tsX + box * 0.58, scanY)
    .stroke({ width: 2.2, color: 0x39ff14, alpha: 0.95 });

  const brkOff = box * 0.72 + Math.sin(t * 3.5) * 4;
  g.moveTo(jsX - brkOff, cy - 22)
    .lineTo(jsX - brkOff - 14, cy)
    .lineTo(jsX - brkOff, cy + 22)
    .moveTo(tsX + brkOff, cy - 22)
    .lineTo(tsX + brkOff + 14, cy)
    .lineTo(tsX + brkOff, cy + 22)
    .stroke({ width: 2.2, color: 0x39ff14, alpha: 0.75 });
}

/**
 * 7. ZIG — Sharp golden-amber ZIG lightning emblem suspended inside a
 * high-voltage containment ring with crackling procedural electric arcs.
 */
function drawZigBolt({ g, w, h, t }: SceneFrameCtx): void {
  const cx = w * 0.5;
  const cy = h * 0.52;
  const s = Math.min(h * 0.36, 68);

  const ringR = s * 1.38;
  const octPts: number[] = [];
  for (let i = 0; i < 8; i++) {
    const a = t * 0.4 + (i / 8) * Math.PI * 2;
    octPts.push(cx + Math.cos(a) * ringR, cy + Math.sin(a) * ringR);
  }
  g.poly(octPts).stroke({ width: 1.5, color: 0xf7a41d, alpha: 0.4 });

  const bOff = s * 0.95;
  g.poly([
    cx - bOff,
    cy - s * 0.55,
    cx - bOff + 14,
    cy - s * 0.55,
    cx - bOff - 2,
    cy - s * 0.35,
    cx - bOff - 2,
    cy + s * 0.55,
    cx - bOff - 16,
    cy + s * 0.55,
    cx - bOff - 16,
    cy - s * 0.38,
  ])
    .fill({ color: 0xf7a41d, alpha: 0.92 })
    .stroke({ width: 1.2, color: 0xffe49e, alpha: 0.8 });

  g.poly([
    cx + bOff,
    cy + s * 0.55,
    cx + bOff - 14,
    cy + s * 0.55,
    cx + bOff + 2,
    cy + s * 0.35,
    cx + bOff + 2,
    cy - s * 0.55,
    cx + bOff + 16,
    cy - s * 0.55,
    cx + bOff + 16,
    cy + s * 0.38,
  ])
    .fill({ color: 0xf7a41d, alpha: 0.92 })
    .stroke({ width: 1.2, color: 0xffe49e, alpha: 0.8 });

  const pulse = 1 + Math.sin(t * 9) * 0.03;
  const zs = s * pulse;
  g.poly([
    cx - zs * 0.56,
    cy - zs * 0.56,
    cx + zs * 0.68,
    cy - zs * 0.56,
    cx - zs * 0.08,
    cy + zs * 0.24,
    cx + zs * 0.56,
    cy + zs * 0.24,
    cx + zs * 0.42,
    cy + zs * 0.56,
    cx - zs * 0.68,
    cy + zs * 0.56,
    cx + zs * 0.08,
    cy - zs * 0.24,
    cx - zs * 0.56,
    cy - zs * 0.24,
  ])
    .fill({ color: 0xf7a41d, alpha: 1 })
    .stroke({ width: 2, color: 0xfff2c2, alpha: 0.95 });

  const arcSeeds = [
    { x0: cx + zs * 0.68, y0: cy - zs * 0.56, a: -0.45 },
    { x0: cx - zs * 0.68, y0: cy + zs * 0.56, a: 2.65 },
    { x0: cx - bOff - 14, y0: cy, a: Math.PI },
    { x0: cx + bOff + 14, y0: cy, a: 0 },
  ];

  for (let idx = 0; idx < arcSeeds.length; idx++) {
    const seed = arcSeeds[idx]!;
    const flicker = Math.sin(t * 28 + idx * 3.7);
    if (flicker < -0.25) continue;

    const ex = cx + Math.cos(seed.a) * ringR;
    const ey = cy + Math.sin(seed.a) * ringR;
    g.moveTo(seed.x0, seed.y0);
    const steps = 4;
    for (let k = 1; k < steps; k++) {
      const f = k / steps;
      const j = Math.sin(t * 55 + k * 7.3 + idx * 2.1) * 11;
      const px = seed.x0 + (ex - seed.x0) * f + Math.sin(seed.a) * j;
      const py = seed.y0 + (ey - seed.y0) * f - Math.cos(seed.a) * j;
      g.lineTo(px, py);
    }
    g.lineTo(ex, ey).stroke({ width: 1.8, color: 0xfff5c7, alpha: 0.92 });
  }
}

/**
 * 8. GO — Cute cyan Go Gopher mascot hopping energetically across the grid
 * while juggling glowing goroutine channel orbs overhead!
 */
function drawGoGopher({ g, w, h, t }: SceneFrameCtx): void {
  const groundY = h * 0.82;
  const cx = w * 0.5 + Math.sin(t * 1.45) * Math.min(w * 0.22, 115);
  const hop = Math.abs(Math.sin(t * 6.5)) * 18;
  const dir = Math.cos(t * 1.45) >= 0 ? 1 : -1;
  const cy = groundY - 40 - hop;

  g.moveTo(w * 0.08, groundY)
    .lineTo(w * 0.92, groundY)
    .stroke({ width: 1.5, color: 0x00add8, alpha: 0.45 });
  g.ellipse(cx, groundY + 2, 28 - hop * 0.35, 6).fill({ color: 0x000000, alpha: 0.55 });

  const orbColors = [0x39ff14, 0xff6a00, 0x24e5ff, 0xffbe2e];
  g.ellipse(cx, cy - 38, 66, 26).stroke({ width: 1, color: 0x00add8, alpha: 0.28 });
  for (let i = 0; i < orbColors.length; i++) {
    const a = t * 4.2 + (i / orbColors.length) * Math.PI * 2;
    const ox = cx + Math.cos(a) * 66;
    const oy = cy - 38 + Math.sin(a) * 26;
    g.circle(ox, oy, 7.5).fill({ color: orbColors[i]!, alpha: 0.25 });
    g.circle(ox, oy, 4.5)
      .fill({ color: orbColors[i]!, alpha: 0.98 })
      .stroke({ width: 1, color: 0xffffff, alpha: 0.8 });
  }

  const cyan = 0x00add8;
  const cyanDark = 0x007d9c;
  const tan = 0xe8cfb2;

  for (const side of [-1, 1]) {
    g.circle(cx + side * 21, cy - 26, 8)
      .fill({ color: cyan, alpha: 1 })
      .stroke({ width: 1.6, color: 0x05171e, alpha: 1 });
    g.circle(cx + side * 21, cy - 26, 4).fill({ color: cyanDark, alpha: 1 });
  }

  g.roundRect(cx - 25, cy - 30, 50, 62, 24)
    .fill({ color: cyan, alpha: 1 })
    .stroke({ width: 1.8, color: 0x05171e, alpha: 1 });

  const pawBounce = Math.sin(t * 13) * 4;
  g.ellipse(cx - 27, cy + 4 - pawBounce, 7, 4.5).fill({ color: tan, alpha: 1 });
  g.ellipse(cx + 27, cy + 4 + pawBounce, 7, 4.5).fill({ color: tan, alpha: 1 });

  g.ellipse(cx - 12, cy + 33, 8, 4.5).fill({ color: tan, alpha: 1 });
  g.ellipse(cx + 12, cy + 33, 8, 4.5).fill({ color: tan, alpha: 1 });

  const lookX = dir * 2.8;
  for (const side of [-1, 1]) {
    const ex = cx + side * 10;
    const ey = cy - 11;
    g.circle(ex, ey, 9)
      .fill({ color: 0xffffff, alpha: 1 })
      .stroke({ width: 1.5, color: 0x05171e, alpha: 1 });
    g.circle(ex + lookX, ey - 1, 3.8).fill({ color: 0x050507, alpha: 1 });
    g.circle(ex + lookX + 1.4, ey - 2.4, 1.3).fill({ color: 0xffffff, alpha: 1 });
  }

  g.roundRect(cx - 5.5, cy + 5, 5, 9, 1.5)
    .fill({ color: 0xffffff, alpha: 1 })
    .stroke({ width: 1, color: 0x05171e, alpha: 0.9 });
  g.roundRect(cx + 0.5, cy + 5, 5, 9, 1.5)
    .fill({ color: 0xffffff, alpha: 1 })
    .stroke({ width: 1, color: 0x05171e, alpha: 0.9 });

  g.ellipse(cx - 5.5, cy + 3.5, 7, 5).fill({ color: tan, alpha: 1 });
  g.ellipse(cx + 5.5, cy + 3.5, 7, 5).fill({ color: tan, alpha: 1 });
  g.ellipse(cx, cy - 0.5, 5.5, 3.5).fill({ color: 0x261d17, alpha: 1 });
}

export const LANGUAGE_SCENE_DRAWERS: Record<string, (ctx: SceneFrameCtx) => void> = {
  "python-slither": drawPythonSlither,
  "kotlin-munch": drawKotlinMunch,
  "cpp-factory": drawCppFactory,
  "rust-supercar": drawRustSupercar,
  "nim-crown": drawNimCrown,
  "jsts-glyph": drawJsTsGlyph,
  "zig-bolt": drawZigBolt,
  "go-gopher": drawGoGopher,
};
