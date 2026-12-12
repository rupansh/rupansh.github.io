import { createSignal, onCleanup, onMount, Show } from "solid-js";

interface TrailPoint {
  x: number;
  y: number;
  bornAt: number;
  hot: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bornAt: number;
  lifeMs: number;
  color: string;
}

interface ConduitCable {
  baseColor: string;
  hiColor: string;
  thickness: number;
  y0: number;
  y1: number;
  ctrlY: number;
  severed: boolean;
  breakX: number;
  twitchPhase: number;
  braided: boolean;
}

interface WireCut {
  x: number;
  y: number;
  angle: number;
  halfLen: number;
  maxHalfW: number;
  bornAt: number;
  lifeMs: number;
  upperProfile: number[];
  lowerProfile: number[];
  cables: ConduitCable[];
}

// Restrained industrial NERV hardware cabling palette (blends with dark CRT aesthetic)
const CABLE_SPECS: Array<{ base: string; hi: string; thick: number; braided: boolean }> = [
  { base: "#24222c", hi: "#4a465c", thick: 3.4, braided: true }, // Heavy braided dark conduit
  { base: "#6e3812", hi: "#c76c22", thick: 2.2, braided: false }, // Copper/amber shielded lead
  { base: "#1d1c24", hi: "#3a384a", thick: 2.8, braided: true }, // Matte charcoal cable
  { base: "#5e151c", hi: "#b82e38", thick: 1.9, braided: false }, // Dark crimson power wire
  { base: "#2e1a59", hi: "#6d42cc", thick: 1.8, braided: false }, // Deep EVA-purple fiber line
  { base: "#17331a", hi: "#368a3e", thick: 1.4, braided: false }, // Low-voltage signal wire
];

const INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, [role="button"], .crt-win__bar, .skill-chip';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function createWireCut(x: number, y: number, combo: number, now: number): WireCut {
  const baseAngles = [-0.46, 0.52, -0.12];
  const baseAngle = baseAngles[combo % baseAngles.length]!;
  const angle = baseAngle + (Math.random() - 0.5) * 0.14;
  // Long, razor-narrow sheet-metal fissure (never a chunky oval)
  const halfLen = 88 + Math.random() * 34;
  const maxHalfW = 7.5 + Math.random() * 3.5;

  const segments = 12;
  const upperProfile: number[] = [];
  const lowerProfile: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    // Sharp razor taper at both ends: pow(sin, 1.45)
    const taper = Math.pow(Math.sin(t * Math.PI), 1.45);
    upperProfile.push(taper * (0.82 + Math.random() * 0.36));
    lowerProfile.push(taper * (0.82 + Math.random() * 0.36));
  }

  const cables: ConduitCable[] = [];
  const count = 6;
  for (let i = 0; i < count; i++) {
    const spec = CABLE_SPECS[i % CABLE_SPECS.length]!;
    // Organic angled routing across the recessed bay (not rigid parallel horizontal bars)
    const spread = maxHalfW * 1.45;
    const y0 = (Math.random() * 2 - 1) * spread;
    const y1 = (Math.random() * 2 - 1) * spread;
    const ctrlY = (y0 + y1) * 0.5 + (Math.random() - 0.5) * 10;
    cables.push({
      baseColor: spec.base,
      hiColor: spec.hi,
      thickness: spec.thick,
      y0,
      y1,
      ctrlY,
      severed: i === 1 || i === 3 || i === 4,
      breakX: (Math.random() - 0.5) * halfLen * 0.72,
      twitchPhase: Math.random() * Math.PI * 2,
      braided: spec.braided,
    });
  }

  return {
    x,
    y,
    angle,
    halfLen,
    maxHalfW,
    bornAt: now,
    lifeMs: 1850,
    upperProfile,
    lowerProfile,
    cables,
  };
}

function strokeCylindricalCable(
  ctx: CanvasRenderingContext2D,
  drawPath: () => void,
  thickness: number,
  baseColor: string,
  hiColor: string,
  braided: boolean,
): void {
  // 1. Cast shadow under cable onto the dark chassis backplate
  ctx.save();
  ctx.translate(0, 1.4);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.85)";
  ctx.lineWidth = thickness + 1.4;
  ctx.lineCap = "round";
  drawPath();
  ctx.stroke();
  ctx.restore();

  // 2. Insulated cable body
  ctx.strokeStyle = baseColor;
  ctx.lineWidth = thickness;
  ctx.lineCap = "round";
  drawPath();
  ctx.stroke();

  // 3. Thin off-center cylindrical specular highlight ridge (gives real 3D tube volume)
  ctx.save();
  ctx.translate(0, -thickness * 0.24);
  ctx.strokeStyle = hiColor;
  ctx.lineWidth = Math.max(0.55, thickness * 0.3);
  if (braided) {
    ctx.setLineDash([2.2, 2.2]);
  }
  drawPath();
  ctx.stroke();
  ctx.restore();
}

/**
 * Sleek animated 2D high-frequency cyber-katana cursor with velocity-reactive
 * lean, restrained plasma glint trail, and recessed sheet-metal wire-cut FX
 * integrated into the dark CRT aesthetic.
 */
export function KatanaCursor() {
  const [enabled, setEnabled] = createSignal(false);
  const [visible, setVisible] = createSignal(false);
  const [hovering, setHovering] = createSignal(false);
  const [slashDir, setSlashDir] = createSignal<0 | 1 | -1>(0);

  let cursorEl: HTMLDivElement | undefined;
  let canvasRef: HTMLCanvasElement | undefined;

  onMount(() => {
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reducedMotion) {
      return;
    }

    setEnabled(true);
    document.documentElement.classList.add("katana-active");

    let curX = -100;
    let curY = -100;
    let lastX = -100;
    let lastY = -100;
    let tiltDeg = 0;
    let combo = 0;
    let lastClickAt = 0;
    let slashTimer: number | undefined;
    let rafId = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;

    const trail: TrailPoint[] = [];
    const sparks: Spark[] = [];
    const cuts: WireCut[] = [];

    const resizeCanvas = () => {
      const canvas = canvasRef;
      if (!canvas) return;
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewW * dpr);
      canvas.height = Math.floor(viewH * dpr);
    };

    window.requestAnimationFrame(resizeCanvas);
    window.addEventListener("resize", resizeCanvas);

    const drawWireCut = (ctx: CanvasRenderingContext2D, cut: WireCut, now: number) => {
      const age = now - cut.bornAt;
      const t = clamp(age / cut.lifeMs, 0, 1);

      let openFactor: number;
      let sealFrac = 1;
      if (t < 0.06) {
        openFactor = t / 0.06;
      } else if (t < 0.66) {
        openFactor = 1;
      } else {
        const healT = (t - 0.66) / 0.34;
        const smoothHeal = healT * healT * (3 - 2 * healT);
        openFactor = 1 - smoothHeal;
        sealFrac = Math.max(0.015, 1 - smoothHeal * 0.94);
      }

      const activeHalfLen = cut.halfLen * sealFrac;
      const activeHalfW = cut.maxHalfW * openFactor;

      ctx.save();
      ctx.translate(cut.x, cut.y);
      ctx.rotate(cut.angle);

      // 1. Razor-sharp high-frequency blade glint flash (first 110ms)
      if (age < 115) {
        const flash = 1 - age / 115;
        const flashLen = cut.halfLen * (1.22 + (1 - flash) * 0.16);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = `rgba(255, 245, 220, ${(flash * 0.92).toFixed(3)})`;
        ctx.lineWidth = 1.8 * flash;
        ctx.beginPath();
        ctx.moveTo(-flashLen, 0);
        ctx.lineTo(flashLen, 0);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 118, 24, ${(flash * 0.45).toFixed(3)})`;
        ctx.lineWidth = 6 * flash;
        ctx.beginPath();
        ctx.moveTo(-flashLen * 0.85, 0);
        ctx.lineTo(flashLen * 0.85, 0);
        ctx.stroke();
        ctx.restore();
      }

      if (activeHalfW > 0.4) {
        const segs = cut.upperProfile.length - 1;
        const buildFissurePath = () => {
          ctx.beginPath();
          for (let i = 0; i <= segs; i++) {
            const u = -activeHalfLen + (i / segs) * (activeHalfLen * 2);
            const uy = -cut.upperProfile[i]! * activeHalfW;
            if (i === 0) ctx.moveTo(u, 0);
            else if (i === segs) ctx.lineTo(u, 0);
            else ctx.lineTo(u, uy);
          }
          for (let i = segs - 1; i >= 1; i--) {
            const u = -activeHalfLen + (i / segs) * (activeHalfLen * 2);
            const ly = cut.lowerProfile[i]! * activeHalfW;
            ctx.lineTo(u, ly);
          }
          ctx.closePath();
        };

        // 2. Clipped recessed dark chassis interior
        ctx.save();
        buildFissurePath();
        ctx.fillStyle = "#030205";
        ctx.fill();
        ctx.clip();

        // Dark brushed metal bulkhead ribs & faint etched circuit traces inside the bay
        ctx.strokeStyle = "rgba(44, 38, 56, 0.55)";
        ctx.lineWidth = 1;
        for (let px = -cut.halfLen; px <= cut.halfLen; px += 18) {
          ctx.beginPath();
          ctx.moveTo(px, -cut.maxHalfW - 2);
          ctx.lineTo(px + 3, cut.maxHalfW + 2);
          ctx.stroke();
        }
        ctx.strokeStyle = "rgba(255, 106, 0, 0.14)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-cut.halfLen, -2);
        ctx.lineTo(-14, -2);
        ctx.lineTo(-9, 3);
        ctx.lineTo(cut.halfLen, 3);
        ctx.stroke();

        // 3. 3D-shaded industrial braided conduits & severed copper-strand leads
        const sec = now / 1000;
        for (const c of cut.cables) {
          if (!c.severed) {
            strokeCylindricalCable(
              ctx,
              () => {
                ctx.beginPath();
                ctx.moveTo(-cut.halfLen - 10, c.y0);
                ctx.quadraticCurveTo(0, c.ctrlY, cut.halfLen + 10, c.y1);
              },
              c.thickness,
              c.baseColor,
              c.hiColor,
              c.braided,
            );
          } else {
            const twitch = Math.sin(sec * 22 + c.twitchPhase) * 1.4 * openFactor;
            const leftX = c.breakX - 5.5;
            const rightX = c.breakX + 5.5;
            const baseMidY = (c.y0 + c.y1) * 0.5 + c.ctrlY * 0.25;
            const leftY = clamp(baseMidY + twitch, -cut.maxHalfW * 0.72, cut.maxHalfW * 0.72);
            const rightY = clamp(
              baseMidY - twitch * 0.85,
              -cut.maxHalfW * 0.72,
              cut.maxHalfW * 0.72,
            );

            strokeCylindricalCable(
              ctx,
              () => {
                ctx.beginPath();
                ctx.moveTo(-cut.halfLen - 10, c.y0);
                ctx.quadraticCurveTo(leftX - 18, c.ctrlY * 0.7, leftX, leftY);
              },
              c.thickness,
              c.baseColor,
              c.hiColor,
              c.braided,
            );

            strokeCylindricalCable(
              ctx,
              () => {
                ctx.beginPath();
                ctx.moveTo(cut.halfLen + 10, c.y1);
                ctx.quadraticCurveTo(rightX + 18, c.ctrlY * 0.7, rightX, rightY);
              },
              c.thickness,
              c.baseColor,
              c.hiColor,
              c.braided,
            );

            // Fine splayed exposed copper wire strands at the severed tips
            ctx.strokeStyle = "#d49548";
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.moveTo(leftX, leftY);
            ctx.lineTo(leftX + 2.8, leftY - 1.2);
            ctx.moveTo(leftX, leftY);
            ctx.lineTo(leftX + 3.1, leftY + 0.9);
            ctx.moveTo(rightX, rightY);
            ctx.lineTo(rightX - 2.8, rightY - 1.0);
            ctx.moveTo(rightX, rightY);
            ctx.lineTo(rightX - 3.0, rightY + 1.1);
            ctx.stroke();

            // Hairline electrical short-circuit arc snapping between severed copper tips
            const arcTrigger = Math.sin(sec * 38 + c.twitchPhase * 4.3);
            if (arcTrigger > 0.55 && openFactor > 0.4) {
              const mx = (leftX + rightX) * 0.5;
              const my = (leftY + rightY) * 0.5 + (Math.random() - 0.5) * 5;
              ctx.save();
              ctx.globalCompositeOperation = "lighter";
              ctx.strokeStyle = "rgba(180, 235, 255, 0.92)";
              ctx.lineWidth = 0.9;
              ctx.beginPath();
              ctx.moveTo(leftX + 2, leftY);
              ctx.lineTo(mx, my);
              ctx.lineTo(rightX - 2, rightY);
              ctx.stroke();
              ctx.restore();
            }
          }
        }

        // Deep inner drop-shadow from the torn sheet-metal top & bottom overhangs (creates recessed 3D depth!)
        const depthShadow = ctx.createLinearGradient(0, -activeHalfW, 0, activeHalfW);
        depthShadow.addColorStop(0, "rgba(0, 0, 0, 0.88)");
        depthShadow.addColorStop(0.28, "rgba(0, 0, 0, 0.08)");
        depthShadow.addColorStop(0.72, "rgba(0, 0, 0, 0.08)");
        depthShadow.addColorStop(1, "rgba(0, 0, 0, 0.88)");
        ctx.fillStyle = depthShadow;
        ctx.fillRect(
          -activeHalfLen - 2,
          -activeHalfW - 2,
          activeHalfLen * 2 + 4,
          activeHalfW * 2 + 4,
        );

        // Subtle CRT scanline integration inside the cut so it blends with the screen raster
        ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
        for (let sy = -Math.ceil(activeHalfW); sy <= Math.ceil(activeHalfW); sy += 3) {
          ctx.fillRect(-activeHalfLen, sy, activeHalfLen * 2, 1);
        }
        ctx.restore();

        // 4. Sheared metallic steel lip + cooling molten incandescence (NO cartoon neon border)
        const heat = Math.pow(clamp(1 - age / 520, 0, 1), 1.6);

        // Dark brushed-steel sheared bevel edge
        buildFissurePath();
        ctx.strokeStyle = `rgba(68, 60, 76, ${(0.85 * Math.min(1, openFactor * 1.8)).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Cooling molten orange-white sear right along the freshly sliced lip
        if (heat > 0.03) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          buildFissurePath();
          ctx.strokeStyle = `rgba(255, ${Math.round(92 + heat * 135)}, ${Math.round(heat * 60)}, ${(heat * 0.92).toFixed(3)})`;
          ctx.lineWidth = 1.2 + heat * 0.8;
          ctx.stroke();
          ctx.restore();
        }

        // 5. Subtle self-sealing weld pinpoint traveling inward as the fissure closes
        if (t >= 0.66) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          for (const tipX of [-activeHalfLen, activeHalfLen]) {
            ctx.fillStyle = "#ffe5ad";
            ctx.beginPath();
            ctx.arc(tipX, 0, 1.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "rgba(255, 110, 20, 0.45)";
            ctx.beginPath();
            ctx.arc(tipX, 0, 4.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      ctx.restore();
    };

    const renderFrame = (now: number) => {
      rafId = 0;

      if (cursorEl) {
        tiltDeg *= 0.84;
        if (Math.abs(tiltDeg) < 0.08) tiltDeg = 0;
        cursorEl.style.transform = `translate3d(${curX - 2}px, ${curY - 2}px, 0) rotate(${tiltDeg.toFixed(2)}deg)`;
      }

      const canvas = canvasRef;
      const ctx = canvas?.getContext("2d");
      if (ctx && canvas) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, viewW, viewH);

        while (trail.length > 0 && now - trail[0]!.bornAt > 120) {
          trail.shift();
        }
        for (let i = cuts.length - 1; i >= 0; i--) {
          if (now - cuts[i]!.bornAt >= cuts[i]!.lifeMs) {
            cuts.splice(i, 1);
          }
        }
        for (let i = sparks.length - 1; i >= 0; i--) {
          if (now - sparks[i]!.bornAt >= sparks[i]!.lifeMs) {
            sparks.splice(i, 1);
          }
        }

        // Subtle razor-thin plasma trail only on rapid sweeps
        if (trail.length >= 2) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.lineCap = "round";
          for (let i = 1; i < trail.length; i++) {
            const p0 = trail[i - 1]!;
            const p1 = trail[i]!;
            const ageFrac = 1 - (now - p1.bornAt) / 120;
            if (ageFrac <= 0) continue;
            const segDist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
            if (segDist < 2 || segDist > 260) continue;

            ctx.strokeStyle = p1.hot
              ? `rgba(255, 130, 36, ${(ageFrac * 0.42).toFixed(3)})`
              : `rgba(110, 255, 92, ${(ageFrac * 0.36).toFixed(3)})`;
            ctx.lineWidth = Math.max(0.6, ageFrac * 2.1);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
          ctx.restore();
        }

        for (const cut of cuts) {
          drawWireCut(ctx, cut, now);
        }

        // Fine hot metallic sparks spraying along the blade cut
        if (sparks.length > 0) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          for (const sp of sparks) {
            const ageSec = (now - sp.bornAt) / 1000;
            const lifeFrac = 1 - (now - sp.bornAt) / sp.lifeMs;
            const sx = sp.x + sp.vx * ageSec;
            const sy = sp.y + sp.vy * ageSec + 320 * ageSec * ageSec;
            const prevSec = Math.max(0, ageSec - 0.02);
            const px = sp.x + sp.vx * prevSec;
            const py = sp.y + sp.vy * prevSec + 320 * prevSec * prevSec;

            ctx.strokeStyle = sp.color;
            ctx.globalAlpha = clamp(lifeFrac, 0, 1);
            ctx.lineWidth = Math.max(0.7, lifeFrac * 1.4);
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(sx, sy);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      if (trail.length > 0 || cuts.length > 0 || sparks.length > 0 || Math.abs(tiltDeg) > 0.08) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const scheduleFrame = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!visible()) setVisible(true);
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = curX;
      lastY = curY;
      curX = e.clientX;
      curY = e.clientY;

      const speed = Math.hypot(dx, dy);
      tiltDeg = clamp(tiltDeg * 0.58 + dx * 0.42, -16, 16);

      const overInteractive = Boolean(
        (e.target as HTMLElement | null)?.closest(INTERACTIVE_SELECTOR),
      );
      setHovering(overInteractive);

      if (speed > 7) {
        trail.push({
          x: curX,
          y: curY,
          bornAt: performance.now(),
          hot: overInteractive || slashDir() !== 0,
        });
        if (trail.length > 14) trail.shift();
      }
      scheduleFrame();
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const now = performance.now();
      if (now - lastClickAt < 500) {
        combo = (combo + 1) % 3;
      } else {
        combo = 0;
      }
      lastClickAt = now;

      const swing: 1 | -1 = combo % 2 === 0 ? 1 : -1;
      setSlashDir(swing);
      if (slashTimer !== undefined) window.clearTimeout(slashTimer);
      slashTimer = window.setTimeout(() => setSlashDir(0), 145);

      const cut = createWireCut(e.clientX, e.clientY, combo, now);
      cuts.push(cut);
      if (cuts.length > 5) cuts.shift();

      const sparkPalette = ["#fff4d6", "#ff8d29", "#ff5900", "#cfeaff"];
      const cosA = Math.cos(cut.angle);
      const sinA = Math.sin(cut.angle);
      for (let i = 0; i < 12; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        const speed = 85 + Math.random() * 230;
        const spread = (Math.random() - 0.5) * 0.85;
        const a = Math.atan2(sinA * dir, cosA * dir) + spread;
        sparks.push({
          x: e.clientX + (Math.random() - 0.5) * 24,
          y: e.clientY + (Math.random() - 0.5) * 6,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 55,
          bornAt: now,
          lifeMs: 220 + Math.random() * 280,
          color: sparkPalette[i % sparkPalette.length]!,
        });
      }

      scheduleFrame();
    };

    const onLeave = () => {
      setVisible(false);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointerleave", onLeave);

    onCleanup(() => {
      document.documentElement.classList.remove("katana-active");
      if (rafId) window.cancelAnimationFrame(rafId);
      if (slashTimer !== undefined) window.clearTimeout(slashTimer);
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerleave", onLeave);
    });
  });

  return (
    <Show when={enabled()}>
      <canvas ref={canvasRef} class="katana-fx-canvas" aria-hidden="true" />

      <div
        ref={cursorEl}
        class="katana-cursor"
        classList={{
          "katana-cursor--hidden": !visible(),
          "katana-cursor--hover": hovering(),
          "katana-cursor--slash-a": slashDir() === 1,
          "katana-cursor--slash-b": slashDir() === -1,
        }}
        aria-hidden="true"
      >
        {/* Sleek, slender curved high-frequency cyber-katana (needle tip hotspot at 2,2) */}
        <svg class="katana-cursor__blade" viewBox="0 0 64 64" fill="none">
          <defs>
            {/* Dark brushed gunmetal titanium spine */}
            <linearGradient
              id="hf-spine"
              x1="2"
              y1="2"
              x2="46"
              y2="46"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stop-color="#e8e6f0" />
              <stop offset="18%" stop-color="#7c7a94" />
              <stop offset="55%" stop-color="#2c2a3a" />
              <stop offset="100%" stop-color="#14131c" />
            </linearGradient>

            {/* Razor-sharp brushed chrome bevel (ha) */}
            <linearGradient
              id="hf-bevel"
              x1="2"
              y1="2"
              x2="44"
              y2="44"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stop-color="#ffffff" />
              <stop offset="28%" stop-color="#d2d8e6" />
              <stop offset="75%" stop-color="#7c879e" />
              <stop offset="100%" stop-color="#3c4252" />
            </linearGradient>

            {/* Cybernetic tsuka hilt wrap */}
            <linearGradient
              id="hf-hilt"
              x1="46"
              y1="46"
              x2="62"
              y2="62"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stop-color="#262038" />
              <stop offset="50%" stop-color="#14111f" />
              <stop offset="100%" stop-color="#30244a" />
            </linearGradient>
          </defs>

          {/* Subtle targeting corner bracket at tip when hovering interactive elements */}
          <g class="katana-cursor__reticle">
            <path d="M0.8 6.5 V0.8 H6.5" stroke="#ff6a00" stroke-width="0.9" />
          </g>

          {/* Long, slender, gracefully curved katana spine (mune) */}
          <path d="M2 2 Q16 11 45.5 41 L43.2 43.2 Q14.5 14 2 2 Z" fill="url(#hf-spine)" />

          {/* Razor-thin high-frequency cutting edge bevel (hamon / ha) */}
          <path d="M2 2 Q13.5 14.5 43.2 43.2 L41.8 44.3 Q12.2 15.6 2 2 Z" fill="url(#hf-bevel)" />

          {/* Recessed fuller conduit (bo-hi) with fine glowing phosphor circuit line */}
          <path
            class="katana-cursor__conduit"
            d="M7.5 6.8 Q19 16.5 41.5 39.2"
            stroke="#39ff14"
            stroke-width="0.95"
            stroke-linecap="round"
          />

          {/* Animated energy pulse traveling along the fuller to the kissaki tip */}
          <path
            class="katana-cursor__pulse"
            d="M41.5 39.2 Q19 16.5 2.5 2.5"
            stroke="#ebffd4"
            stroke-width="1.15"
            stroke-dasharray="5 34"
            stroke-linecap="round"
          />

          {/* Metallic habaki (blade collar) */}
          <path d="M41 40.5 L44.5 37 L47 39.5 L43.5 43 Z" fill="#8b7355" />
          <path d="M41.8 41.2 L45.3 37.7" stroke="#e6c48a" stroke-width="0.7" />

          {/* Sleek low-profile asymmetrical dark-titanium mecha tsuba (guard) */}
          <path
            d="M48.5 36.2 L50 37.7 L41.2 46.5 L39.7 45 L42.8 41.9 L45.4 39.3 Z"
            fill="#1e1c28"
            stroke="#544f66"
            stroke-width="0.65"
          />
          {/* Tiny glowing amber energy slit inside the guard */}
          <path
            class="katana-cursor__led"
            d="M44.2 41.2 L46.2 39.2"
            stroke="#ff6a00"
            stroke-width="1.3"
            stroke-linecap="round"
          />

          {/* Slender wrapped hilt (tsuka) with fine purple diamond ito-wrap */}
          <path d="M46.8 42.4 L60.2 55.8 L57.4 58.6 L44 45.2 Z" fill="url(#hf-hilt)" />
          <path
            d="M46.5 45.5 L48.8 43.2 M49.5 48.5 L51.8 46.2 M52.5 51.5 L54.8 49.2 M55.5 54.5 L57.8 52.2"
            stroke="#6b2cf5"
            stroke-width="1.15"
          />
          {/* Steel pommel cap (kashira) */}
          <path d="M58.8 54.6 L61.6 57.4 L58.6 60.4 L55.8 57.6 Z" fill="#3a364a" />
          <path d="M59.2 55.2 L61 57" stroke="#ff6a00" stroke-width="0.8" />
        </svg>
      </div>
    </Show>
  );
}
