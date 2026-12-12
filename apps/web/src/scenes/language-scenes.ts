import type { Graphics } from "pixi.js";

export interface SceneFrameCtx {
  g: Graphics;
  w: number;
  h: number;
  t: number;
  dt: number;
}

/**
 * 1. PYTHON — Articulated blue/gold python serpent slithering in a smooth
 * sinusoidal wave across the CRT stage with diamond scales, glowing eyes,
 * and an animated flickering crimson forked tongue.
 */
function drawPythonSlither({ g, w, h, t }: SceneFrameCtx): void {
  const segCount = 60;
  const speed = 1.65;
  const bodyLen = Math.min(w * 0.62, 390);
  const travelSpan = w + bodyLen + 80;
  // Loop smoothly left-to-right across the CRT monitor, starting centered on frame 0
  const headX = ((((t * 115 + w * 0.72) % travelSpan) + travelSpan) % travelSpan) - 40;
  const cy = h * 0.52;
  const amp = Math.min(h * 0.27, 62);
  const waveFreq = 0.024;

  // Faint target tracking line ahead of the snake
  g.moveTo(0, cy).lineTo(w, cy).stroke({ width: 1, color: 0x3776ab, alpha: 0.22 });

  const pts: Array<{ x: number; y: number; r: number; angle: number }> = [];
  for (let i = 0; i < segCount; i++) {
    const frac = i / (segCount - 1); // 0 = head, 1 = tail
    const sx = headX - frac * bodyLen;
    const sy = cy + Math.sin(sx * waveFreq - t * speed * 2.1) * amp;
    const dyDx = Math.cos(sx * waveFreq - t * speed * 2.1) * amp * waveFreq;
    const angle = Math.atan2(dyDx, 1);

    // Taper smoothly toward neck & tail with full overlap along steep slopes
    const r =
      i === 0 ? 14 : i < 5 ? 11 + i * 0.65 : Math.max(3.6, (1 - Math.pow(frac, 1.5)) * 14.5);

    pts.push({ x: sx, y: sy, r, angle });
  }

  // Draw tail-to-head so front segments naturally overlap back segments
  for (let i = segCount - 1; i >= 1; i--) {
    const p = pts[i]!;
    if (p.x < -30 || p.x > w + 30) continue;
    // Python official dual-tone scheme: blue (#3776ab) + gold (#ffd43b) bands
    const isGoldHalf = i >= Math.floor(segCount * 0.5);
    const baseColor = isGoldHalf ? 0xffd43b : 0x3776ab;
    const hiColor = isGoldHalf ? 0xfff099 : 0x5ca6e6;
    const rimColor = isGoldHalf ? 0x9e7408 : 0x1a3d5c;

    // Ground drop shadow
    g.circle(p.x, p.y + 8, p.r * 0.85).fill({ color: 0x000000, alpha: 0.42 });

    // Segment body
    g.circle(p.x, p.y, p.r).fill({ color: baseColor, alpha: 0.98 });
    g.circle(p.x, p.y, p.r).stroke({ width: 1.2, color: rimColor, alpha: 0.9 });

    // Dorsal diamond scale pattern
    if (i % 2 === 0 && p.r > 4.5) {
      const dr = p.r * 0.48;
      const ca = Math.cos(p.angle);
      const sa = Math.sin(p.angle);
      g.poly([
        p.x + ca * dr,
        p.y + sa * dr,
        p.x - sa * (dr * 0.7),
        p.y + ca * (dr * 0.7),
        p.x - ca * dr,
        p.y - sa * dr,
        p.x + sa * (dr * 0.7),
        p.y - ca * (dr * 0.7),
      ]).fill({ color: hiColor, alpha: 0.55 });
    }
  }

  // Sculpted Python head
  const head = pts[0]!;
  if (head.x > -40 && head.x < w + 40) {
    const ca = Math.cos(head.angle);
    const sa = Math.sin(head.angle);
    const nx = -sa;
    const ny = ca;

    // Flickering crimson forked tongue
    const tongueCycle = Math.sin(t * 9.5);
    if (tongueCycle > -0.15) {
      const ext = 14 + Math.max(0, tongueCycle) * 14;
      const wag = Math.sin(t * 28) * 3.5;
      const baseX = head.x + ca * 15;
      const baseY = head.y + sa * 15;
      const midX = head.x + ca * (15 + ext * 0.65) + nx * wag * 0.5;
      const midY = head.y + sa * (15 + ext * 0.65) + ny * wag * 0.5;
      const tip1X = head.x + ca * (15 + ext) + nx * (4.5 + wag);
      const tip1Y = head.y + sa * (15 + ext) + ny * (4.5 + wag);
      const tip2X = head.x + ca * (15 + ext) + nx * (-4.5 + wag);
      const tip2Y = head.y + sa * (15 + ext) + ny * (-4.5 + wag);

      g.moveTo(baseX, baseY)
        .lineTo(midX, midY)
        .lineTo(tip1X, tip1Y)
        .moveTo(midX, midY)
        .lineTo(tip2X, tip2Y)
        .stroke({ width: 1.8, color: 0xff2a3c, alpha: 0.95 });
    }

    // Angular sculpted python snout
    g.poly([
      head.x + ca * 18,
      head.y + sa * 18,
      head.x + ca * 6 + nx * 13,
      head.y + sa * 6 + ny * 13,
      head.x - ca * 12 + nx * 11,
      head.y - sa * 12 + ny * 11,
      head.x - ca * 14,
      head.y - sa * 14,
      head.x - ca * 12 - nx * 11,
      head.y - sa * 12 - ny * 11,
      head.x + ca * 6 - nx * 13,
      head.y + sa * 6 - ny * 13,
    ])
      .fill({ color: 0x3776ab, alpha: 1 })
      .stroke({ width: 1.5, color: 0xffd43b, alpha: 0.85 });

    // Glowing gold/green eyes
    const eyeOffFwd = 4;
    const eyeOffSide = 6.5;
    for (const side of [-1, 1]) {
      const ex = head.x + ca * eyeOffFwd + nx * eyeOffSide * side;
      const ey = head.y + sa * eyeOffFwd + ny * eyeOffSide * side;
      g.circle(ex, ey, 3.2).fill({ color: 0xffd43b, alpha: 1 });
      g.circle(ex + ca * 1, ey + sa * 1, 1.4).fill({ color: 0x050507, alpha: 1 });
    }
  }
}

/**
 * 2. KOTLIN — Faceted purple/magenta/orange Kotlin emblem hinged like mecha jaws,
 * chasing and munching terrified green Android Bugdroid bots into pixel crumbs.
 */
function drawKotlinMunch({ g, w, h, t }: SceneFrameCtx): void {
  const cy = h * 0.54;
  const cycleLen = 3.2; // seconds per chomp cycle
  const cycleT = (t % cycleLen) / cycleLen;

  // Kotlin chomper sweeps right while Android droid tries to outrun it
  const kotlinX = w * (0.16 + cycleT * 0.62);
  const chompPhase = Math.abs(Math.sin(t * 7.8));
  const jawOpen = 0.08 + chompPhase * 0.44; // radians
  const size = Math.min(h * 0.29, 54);

  // Dashed target track
  g.moveTo(w * 0.06, cy + size * 0.95)
    .lineTo(w * 0.94, cy + size * 0.95)
    .stroke({ width: 1, color: 0x7f52ff, alpha: 0.35 });

  // Android bugdroid ahead of Kotlin until bitten at cycleT >= 0.72
  const bitten = cycleT >= 0.72;
  const droidX = Math.min(w * 0.84, w * (0.48 + cycleT * 0.42));
  const droidHop = Math.abs(Math.sin(t * 14)) * 7;
  const droidY = cy + 6 - droidHop;

  if (!bitten) {
    drawAndroidBot(g, droidX, droidY, 1.0, t);
    // Panic sweat drops above the fleeing Android bot
    const sweatY = droidY - 34 - Math.sin(t * 18) * 3;
    g.circle(droidX + 18, sweatY, 2.5).fill({ color: 0x24e5ff, alpha: 0.85 });
    g.circle(droidX + 23, sweatY + 5, 1.8).fill({ color: 0x24e5ff, alpha: 0.65 });
  } else {
    // Explosion of green Android pixel crumbs on chomp!
    const burst = (cycleT - 0.72) / 0.28;
    const biteX = kotlinX + size * 0.75;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.3;
      const dist = 10 + burst * (52 + (i % 4) * 18);
      const px = biteX + Math.cos(a) * dist;
      const py = cy + Math.sin(a) * dist + burst * burst * 24;
      const ps = Math.max(1.5, (1 - burst) * 6.5);
      g.rect(px - ps * 0.5, py - ps * 0.5, ps, ps).fill({
        color: i % 3 === 0 ? 0xffffff : 0x3ddc84,
        alpha: 1 - burst,
      });
    }
  }

  // Draw the hinged Kotlin emblem (pivot at left-center spine)
  const pivotX = kotlinX - size * 0.45;
  const pivotY = cy;

  const rotPt = (lx: number, ly: number, ang: number): [number, number] => {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    return [pivotX + lx * c - ly * s, pivotY + lx * s + ly * c];
  };

  // Upper jaw (orange-to-magenta Kotlin top wedge)
  const uAng = -jawOpen;
  const [u0x, u0y] = rotPt(0, -size, uAng);
  const [u1x, u1y] = rotPt(size * 1.65, -size, uAng);
  const [u2x, u2y] = rotPt(0, 2, uAng);
  const [uMidX, uMidY] = rotPt(size * 0.82, -size, uAng);

  // Purple top-left facet
  g.poly([u0x, u0y, uMidX, uMidY, u2x, u2y]).fill({ color: 0x7f52ff, alpha: 0.98 });
  // Vivid magenta/orange upper blade facet
  g.poly([uMidX, uMidY, u1x, u1y, u2x, u2y]).fill({ color: 0xff6a00, alpha: 0.96 });
  g.poly([u0x, u0y, u1x, u1y, u2x, u2y]).stroke({ width: 1.5, color: 0xffbe2e, alpha: 0.85 });

  // Glowing predatory cyber-eye on upper Kotlin jaw
  const [eyeX, eyeY] = rotPt(size * 0.42, -size * 0.58, uAng);
  g.circle(eyeX, eyeY, 4.2).fill({ color: 0x050507, alpha: 1 });
  g.circle(eyeX + 1, eyeY, 2.1).fill({ color: 0x39ff14, alpha: 1 });

  // Lower jaw (deep violet/magenta Kotlin bottom wedge)
  const lAng = jawOpen * 0.85;
  const [l0x, l0y] = rotPt(0, -2, lAng);
  const [l1x, l1y] = rotPt(size * 1.65, size, lAng);
  const [l2x, l2y] = rotPt(0, size, lAng);
  g.poly([l0x, l0y, l1x, l1y, l2x, l2y])
    .fill({ color: 0xc711e1, alpha: 0.96 })
    .stroke({ width: 1.5, color: 0x7f52ff, alpha: 0.95 });

  // Inner hinge glowing core
  g.circle(pivotX + 4, pivotY, 4.5).fill({ color: 0xffbe2e, alpha: 0.9 });
}

function drawAndroidBot(g: Graphics, x: number, y: number, s: number, t: number): void {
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

  // Wide panicked eyes looking back at Kotlin
  g.circle(x - 6 * s, y - 9 * s, 2.7 * s).fill({ color: 0x050507, alpha: 1 });
  g.circle(x + 6 * s, y - 9 * s, 2.7 * s).fill({ color: 0x050507, alpha: 1 });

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

      // Dark billowing soot outer cloud
      g.circle(px, py, pr).fill({ color: 0x3b3648, alpha });
      // Warm furnace under-lit core near stack mouth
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

    // Amber-black warning band near top of stack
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

  // 80s synthwave perspective highway grid scrolling beneath the car
  g.moveTo(0, horizonY).lineTo(w, horizonY).stroke({ width: 1.4, color: 0xb7410e, alpha: 0.7 });

  // Radiating perspective lane rails
  const vpX = w * 0.78;
  for (let i = -5; i <= 5; i++) {
    const bx = vpX + i * (w * 0.18);
    g.moveTo(vpX, horizonY).lineTo(bx, h).stroke({ width: 1, color: 0xb7410e, alpha: 0.28 });
  }

  // Scrolling horizontal speed-road dashes
  for (let i = 0; i < 7; i++) {
    const frac = (((t * 1.4 + i / 7) % 1) + 1) % 1;
    const ly = horizonY + Math.pow(frac, 1.9) * (h - horizonY);
    g.moveTo(0, ly)
      .lineTo(w, ly)
      .stroke({ width: 1 + frac * 1.2, color: 0xff6a00, alpha: 0.16 + frac * 0.25 });
  }

  // High-speed streaking wind lines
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

  // Supercar chassis (centered with slight high-RPM engine suspension vibration)
  const bob = Math.sin(t * 36) * 1.1;
  const cx = w * 0.48 + Math.sin(t * 2.1) * 14;
  const cy = roadY - 22 + bob;

  // Ground shadow under car
  g.ellipse(cx, roadY + 4, 114, 10).fill({ color: 0x000000, alpha: 0.65 });

  // Headlight beam cone slicing forward
  g.poly([cx + 102, cy + 2, cx + 255, cy - 16, cx + 255, cy + 28, cx + 102, cy + 12]).fill({
    color: 0xffbe2e,
    alpha: 0.14,
  });

  // Twin afterburner exhaust flames shooting left from rear diffuser
  const flameLen = 28 + Math.sin(t * 48) * 12 + Math.cos(t * 71) * 8;
  g.poly([cx - 102, cy + 5, cx - 102 - flameLen, cy + 10, cx - 102, cy + 16]).fill({
    color: 0xff5a00,
    alpha: 0.88,
  });
  g.poly([cx - 102, cy + 7, cx - 102 - flameLen * 0.58, cy + 10, cx - 102, cy + 14]).fill({
    color: 0xfff0b3,
    alpha: 0.95,
  });

  // Rear carbon/rust Countach-style wing
  g.poly([cx - 108, cy - 24, cx - 86, cy - 24, cx - 82, cy - 18, cx - 106, cy - 18])
    .fill({ color: 0x8a2c07, alpha: 1 })
    .stroke({ width: 1.2, color: 0xe86a2c, alpha: 0.9 });
  g.rect(cx - 96, cy - 18, 6, 12).fill({ color: 0x5c1d05, alpha: 1 });

  // Main wedge rust-brown supercar silhouette (#b7410e rust metallic)
  g.poly([
    cx - 102,
    cy + 15, // rear lower bumper
    cx - 104,
    cy - 6, // rear deck
    cx - 64,
    cy - 14, // engine louvers
    cx - 26,
    cy - 36, // roof peak
    cx + 16,
    cy - 34, // windshield top
    cx + 68,
    cy - 10, // sloped nose
    cx + 108,
    cy + 2, // front splitter tip
    cx + 104,
    cy + 16, // front chin
  ])
    .fill({ color: 0xb7410e, alpha: 1 })
    .stroke({ width: 1.6, color: 0xf0854a, alpha: 0.95 });

  // Lower oxidized darker rust-iron aero skirt
  g.poly([cx - 100, cy + 6, cx + 104, cy + 8, cx + 104, cy + 16, cx - 100, cy + 16]).fill({
    color: 0x6e2306,
    alpha: 0.96,
  });

  // Specular metallic ridge accent along door & fender
  g.moveTo(cx - 94, cy - 3)
    .lineTo(cx - 24, cy - 12)
    .lineTo(cx + 98, cy + 4)
    .stroke({ width: 1.8, color: 0xffaa6e, alpha: 0.72 });

  // Dark tinted cockpit canopy & side vent
  g.poly([cx - 22, cy - 31, cx + 14, cy - 30, cx + 50, cy - 12, cx - 28, cy - 12])
    .fill({ color: 0x111524, alpha: 0.96 })
    .stroke({ width: 1.1, color: 0x24e5ff, alpha: 0.5 });

  // Rear brake LED & front pop-up amber headlight
  g.rect(cx - 104, cy - 4, 6, 6).fill({ color: 0xff1e27, alpha: 1 });
  g.rect(cx + 96, cy + 1, 9, 5).fill({ color: 0xfff2a6, alpha: 1 });

  // Spinning spoked wheels (rear + front)
  for (const wx of [cx - 64, cx + 66]) {
    const wy = cy + 16;
    const wr = 18;
    // Wheel well cutout
    g.circle(wx, wy, wr + 3).fill({ color: 0x050507, alpha: 1 });
    // Tire
    g.circle(wx, wy, wr)
      .fill({ color: 0x17151f, alpha: 1 })
      .stroke({ width: 2, color: 0x3b354a, alpha: 0.9 });
    // Metallic rim
    g.circle(wx, wy, wr * 0.62)
      .fill({ color: 0x262133, alpha: 1 })
      .stroke({ width: 1.5, color: 0xd47644, alpha: 0.95 });
    // Rotating spokes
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
 * 5. NIM — Ornate floating royal golden Nim crown levitating above a rotating
 * hexagonal halo pedestal with radiant rays and orbiting jewel glints.
 */
function drawNimCrown({ g, w, h, t }: SceneFrameCtx): void {
  const cx = w * 0.5;
  const cy = h * 0.52 + Math.sin(t * 2.6) * 8;
  const s = Math.min(h * 0.34, 64);

  // Radiant golden light rays fanning behind the crown
  for (let i = 0; i < 12; i++) {
    const a = t * 0.35 + (i / 12) * Math.PI * 2;
    const r0 = s * 0.45;
    const r1 = s * (1.45 + (i % 2) * 0.35);
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
      .lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
      .stroke({ width: 1.4, color: 0xffe953, alpha: 0.16 });
  }

  // Perspective rotating royal halo ring beneath the crown
  const ringY = h * 0.78;
  g.ellipse(cx, ringY, s * 1.25, s * 0.24).stroke({ width: 1.5, color: 0xffe953, alpha: 0.45 });
  g.ellipse(cx, ringY, s * 0.85, s * 0.16).stroke({ width: 1, color: 0xff6a00, alpha: 0.55 });

  // Crown silhouette (iconic Nim 5-spire crown with shaded metallic facets)
  const wTop = s * 1.25;
  const wBot = s * 0.92;
  const bandY = cy + s * 0.36;
  const baseY = cy + s * 0.58;

  // Back dark-gold crown spires for depth
  g.poly([
    cx - wBot * 0.65,
    bandY,
    cx - wTop * 0.52,
    cy - s * 0.42,
    cx - wBot * 0.15,
    bandY,
    cx + wBot * 0.15,
    bandY,
    cx + wTop * 0.52,
    cy - s * 0.42,
    cx + wBot * 0.65,
    bandY,
  ]).fill({ color: 0x9e6a0c, alpha: 0.95 });

  // Main front golden Nim crown polygon
  g.poly([
    cx - wBot,
    bandY,
    cx - wTop,
    cy - s * 0.38,
    cx - wBot * 0.46,
    cy + s * 0.04,
    cx,
    cy - s * 0.68,
    cx + wBot * 0.46,
    cy + s * 0.04,
    cx + wTop,
    cy - s * 0.38,
    cx + wBot,
    bandY,
  ])
    .fill({ color: 0xffe953, alpha: 0.98 })
    .stroke({ width: 2, color: 0xfff8c4, alpha: 0.9 });

  // Shaded right-side bevel facet
  g.poly([
    cx,
    cy - s * 0.68,
    cx + wBot * 0.46,
    cy + s * 0.04,
    cx + wTop,
    cy - s * 0.38,
    cx + wBot,
    bandY,
    cx,
    bandY,
  ]).fill({ color: 0xd99b16, alpha: 0.52 });

  // Ornate crown base band
  g.roundRect(cx - wBot, bandY - 2, wBot * 2, baseY - bandY + 2, 3)
    .fill({ color: 0xe6a817, alpha: 1 })
    .stroke({ width: 1.5, color: 0xfff4a8, alpha: 0.9 });

  // Crown spire tip orbs
  const tips: Array<[number, number]> = [
    [cx - wTop, cy - s * 0.42],
    [cx, cy - s * 0.72],
    [cx + wTop, cy - s * 0.42],
  ];
  for (const [tx, ty] of tips) {
    g.circle(tx, ty, 5).fill({ color: 0xfff8c4, alpha: 1 });
  }

  // Embedded jewels along the band
  const gems: Array<{ x: number; color: number }> = [
    { x: cx - wBot * 0.52, color: 0x39ff14 },
    { x: cx, color: 0xff1e27 },
    { x: cx + wBot * 0.52, color: 0x7834ff },
  ];
  for (const gem of gems) {
    const gy = (bandY + baseY) * 0.5;
    g.poly([gem.x, gy - 5, gem.x + 5, gy, gem.x, gy + 5, gem.x - 5, gy])
      .fill({ color: gem.color, alpha: 1 })
      .stroke({ width: 1, color: 0xffffff, alpha: 0.8 });
  }

  // Orbiting 4-point star sparkles
  for (let i = 0; i < 6; i++) {
    const a = t * 1.4 + (i / 6) * Math.PI * 2;
    const sx = cx + Math.cos(a) * (s * 1.48);
    const sy = cy + Math.sin(a) * (s * 0.65);
    const sp = 3 + (0.5 + 0.5 * Math.sin(t * 7 + i * 1.7)) * 5;
    g.moveTo(sx - sp, sy)
      .lineTo(sx + sp, sy)
      .moveTo(sx, sy - sp)
      .lineTo(sx, sy + sp)
      .stroke({ width: 1.5, color: 0xfff8c4, alpha: 0.9 });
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

  // Connecting typed data bus between JS -> TS
  for (let i = -1; i <= 1; i++) {
    const by = cy + i * 14;
    g.moveTo(jsX + box * 0.5, by)
      .lineTo(tsX - box * 0.5, by)
      .stroke({ width: 1.4, color: 0x3178c6, alpha: 0.55 });
    // Data packet sliding from JS into TS
    const pFrac = (((t * 1.1 + (i + 1) * 0.33) % 1) + 1) % 1;
    const px = jsX + box * 0.5 + pFrac * (tsX - jsX - box);
    g.rect(px - 4, by - 2.5, 8, 5).fill({
      color: pFrac > 0.5 ? 0x39ff14 : 0xf7df1e,
      alpha: 0.95,
    });
  }

  // JS Square Badge (#f7df1e)
  g.rect(jsX - box * 0.5, jsY - box * 0.5, box, box)
    .fill({ color: 0xf7df1e, alpha: 0.96 })
    .stroke({ width: 2, color: 0xfff499, alpha: 0.9 });

  // Crisp vector "J" and "S" strokes inside JS badge
  const u = box * 0.1;
  // J
  g.moveTo(jsX - u * 0.6, jsY - u * 0.4)
    .lineTo(jsX - u * 0.6, jsY + u * 2.6)
    .lineTo(jsX - u * 2.1, jsY + u * 3.1)
    .lineTo(jsX - u * 3.1, jsY + u * 2.2)
    .stroke({ width: u * 0.95, color: 0x0b0a0e, cap: "square", join: "miter" });
  // S
  g.moveTo(jsX + u * 3.4, jsY + u * 0.1)
    .lineTo(jsX + u * 1.3, jsY - u * 0.3)
    .lineTo(jsX + u * 0.9, jsY + u * 0.9)
    .lineTo(jsX + u * 3.2, jsY + u * 1.7)
    .lineTo(jsX + u * 3.2, jsY + u * 2.9)
    .lineTo(jsX + u * 1.0, jsY + u * 3.0)
    .stroke({ width: u * 0.95, color: 0x0b0a0e, cap: "square", join: "miter" });

  // TS Square Badge (#3178c6)
  g.rect(tsX - box * 0.5, tsY - box * 0.5, box, box)
    .fill({ color: 0x3178c6, alpha: 0.96 })
    .stroke({ width: 2, color: 0x7bc2ff, alpha: 0.95 });

  // Crisp vector "T" and "S" strokes inside TS badge
  // T
  g.moveTo(tsX - u * 3.4, jsY - jsY + tsY - u * 0.2)
    .lineTo(tsX - u * 0.2, tsY - u * 0.2)
    .moveTo(tsX - u * 1.8, tsY - u * 0.2)
    .lineTo(tsX - u * 1.8, tsY + u * 3.1)
    .stroke({ width: u * 0.95, color: 0xffffff, cap: "square" });
  // S
  g.moveTo(tsX + u * 3.4, tsY + u * 0.1)
    .lineTo(tsX + u * 1.3, tsY - u * 0.3)
    .lineTo(tsX + u * 0.9, tsY + u * 0.9)
    .lineTo(tsX + u * 3.2, tsY + u * 1.7)
    .lineTo(tsX + u * 3.2, tsY + u * 2.9)
    .lineTo(tsX + u * 1.0, tsY + u * 3.0)
    .stroke({ width: u * 0.95, color: 0xffffff, cap: "square", join: "miter" });

  // Sweeping neon-green Type-Check Scanner Laser across the TS plate
  const scanY = tsY - box * 0.5 + (Math.sin(t * 2.8) + 1) * 0.5 * box;
  g.moveTo(tsX - box * 0.58, scanY)
    .lineTo(tsX + box * 0.58, scanY)
    .stroke({ width: 2.2, color: 0x39ff14, alpha: 0.95 });

  // Flanking <T> generic chevrons outside the badges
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

  // Outer rotating high-voltage octagon containment ring
  const ringR = s * 1.38;
  const octPts: number[] = [];
  for (let i = 0; i < 8; i++) {
    const a = t * 0.4 + (i / 8) * Math.PI * 2;
    octPts.push(cx + Math.cos(a) * ringR, cy + Math.sin(a) * ringR);
  }
  g.poly(octPts).stroke({ width: 1.5, color: 0xf7a41d, alpha: 0.4 });

  // Flanking Zig angular brackets ([  Z  ])
  const bOff = s * 0.95;
  // Left bracket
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

  // Right bracket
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

  // Iconic sharp diagonal Z lightning mark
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

  // Crackling high-voltage electric arcs snapping from Z tips to outer ring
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

  // Ground line & dynamic shadow
  g.moveTo(w * 0.08, groundY)
    .lineTo(w * 0.92, groundY)
    .stroke({ width: 1.5, color: 0x00add8, alpha: 0.45 });
  g.ellipse(cx, groundY + 2, 28 - hop * 0.35, 6).fill({ color: 0x000000, alpha: 0.55 });

  // Concurrency goroutine channel orbs juggled in an arc over the gopher!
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

  // Little round ears
  for (const side of [-1, 1]) {
    g.circle(cx + side * 21, cy - 26, 8)
      .fill({ color: cyan, alpha: 1 })
      .stroke({ width: 1.6, color: 0x05171e, alpha: 1 });
    g.circle(cx + side * 21, cy - 26, 4).fill({ color: cyanDark, alpha: 1 });
  }

  // Pill-shaped iconic Go Gopher body
  g.roundRect(cx - 25, cy - 30, 50, 62, 24)
    .fill({ color: cyan, alpha: 1 })
    .stroke({ width: 1.8, color: 0x05171e, alpha: 1 });

  // Cute paws reaching up to juggle
  const pawBounce = Math.sin(t * 13) * 4;
  g.ellipse(cx - 27, cy + 4 - pawBounce, 7, 4.5).fill({ color: tan, alpha: 1 });
  g.ellipse(cx + 27, cy + 4 + pawBounce, 7, 4.5).fill({ color: tan, alpha: 1 });

  // Feet
  g.ellipse(cx - 12, cy + 33, 8, 4.5).fill({ color: tan, alpha: 1 });
  g.ellipse(cx + 12, cy + 33, 8, 4.5).fill({ color: tan, alpha: 1 });

  // Big iconic googly eyes tracking movement direction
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

  // Buck teeth sticking out below snout
  g.roundRect(cx - 5.5, cy + 5, 5, 9, 1.5)
    .fill({ color: 0xffffff, alpha: 1 })
    .stroke({ width: 1, color: 0x05171e, alpha: 0.9 });
  g.roundRect(cx + 0.5, cy + 5, 5, 9, 1.5)
    .fill({ color: 0xffffff, alpha: 1 })
    .stroke({ width: 1, color: 0x05171e, alpha: 0.9 });

  // Tan snout cheeks + shiny dark button nose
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
