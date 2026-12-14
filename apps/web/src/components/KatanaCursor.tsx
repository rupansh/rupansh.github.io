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

interface ArcAnchor {
  uFrac: number;
  phase: number;
  freq: number;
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
  arcs: ArcAnchor[];
}

const INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, summary, label, [role="button"], .crt-win__bar';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function createWireCut(x: number, y: number, combo: number, now: number): WireCut {
  const baseAngles = [-0.44, 0.48, -0.1];
  const baseAngle = baseAngles[combo % baseAngles.length]!;
  const angle = baseAngle + (Math.random() - 0.5) * 0.16;
  // Crisp sheet-metal gash wide enough to reveal recessed NERV hardware & braided cabling
  const halfLen = 96 + Math.random() * 38;
  const maxHalfW = 14 + Math.random() * 5.5;

  const segments = 24;
  const upperProfile: number[] = [];
  const lowerProfile: number[] = [];
  // Smooth surgical high-frequency katana shear with subtle organic asymmetry (no jagged zigzag)
  const phaseU = Math.random() * Math.PI * 2;
  const phaseL = Math.random() * Math.PI * 2;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const taper = Math.pow(Math.sin(t * Math.PI), 1.38);
    const waveU = 1 + 0.08 * Math.sin(t * Math.PI * 3 + phaseU) + (Math.random() - 0.5) * 0.04;
    const waveL = 1 + 0.08 * Math.sin(t * Math.PI * 3 + phaseL) + (Math.random() - 0.5) * 0.04;
    upperProfile.push(taper * waveU);
    lowerProfile.push(taper * waveL);
  }

  const arcs: ArcAnchor[] = [
    { uFrac: -0.32 + (Math.random() - 0.5) * 0.16, phase: Math.random() * 10, freq: 29 },
    { uFrac: 0.24 + (Math.random() - 0.5) * 0.2, phase: Math.random() * 10, freq: 37 },
  ];

  return {
    x,
    y,
    angle,
    halfLen,
    maxHalfW,
    bornAt: now,
    lifeMs: 2100,
    upperProfile,
    lowerProfile,
    arcs,
  };
}

/**
 * Animated 2D cyber-katana cursor sprite with velocity-reactive lean,
 * aligned fuller plasma pulse, and recessed NERV hardware wire-cut FX
 * that slices open the webpage to reveal world-locked internal circuitry.
 */
export function KatanaCursor() {
  const [enabled, setEnabled] = createSignal(false);
  const [visible, setVisible] = createSignal(false);
  const [hovering, setHovering] = createSignal(false);
  const [slashDir, setSlashDir] = createSignal<0 | 1 | -1>(0);

  let cursorEl: HTMLDivElement | undefined;
  let canvasRef: HTMLCanvasElement | undefined;

  const baseUrl = import.meta.env.BASE_URL;
  const spriteUrl = `${baseUrl}sprites/katana-cursor.webp`;
  const gutsUrl = `${baseUrl}textures/nerv-guts.webp`;

  onMount(() => {
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reducedMotion) {
      return;
    }

    setEnabled(true);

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

    // Lazy-loaded world-locked NERV hardware substrate revealed inside katana cuts
    let gutsPattern: CanvasPattern | null = null;
    const gutsImg = new Image();
    gutsImg.decoding = "async";
    gutsImg.onload = () => {
      const ctx = canvasRef?.getContext("2d");
      if (!ctx) return;
      const pattern = ctx.createPattern(gutsImg, "repeat");
      if (pattern) {
        gutsPattern = pattern;
      }
    };
    gutsImg.src = gutsUrl;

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
      if (t < 0.055) {
        // Snappy spring-open right as the blade tears through
        const u = t / 0.055;
        openFactor = 1 - Math.pow(1 - u, 3);
      } else if (t < 0.68) {
        openFactor = 1;
      } else {
        const healT = (t - 0.68) / 0.32;
        const smoothHeal = healT * healT * (3 - 2 * healT);
        openFactor = 1 - smoothHeal;
        sealFrac = Math.max(0.01, 1 - smoothHeal * 0.92);
      }

      const activeHalfLen = cut.halfLen * sealFrac;
      const activeHalfW = cut.maxHalfW * openFactor;
      const heat = Math.pow(clamp(1 - age / 460, 0, 1), 1.65);

      ctx.save();
      ctx.translate(cut.x, cut.y);
      ctx.rotate(cut.angle);

      // 1. Crisp high-frequency blade glint flash across the cut axis (first 95ms)
      if (age < 95) {
        const flash = 1 - age / 95;
        const flashLen = cut.halfLen * (1.2 + (1 - flash) * 0.14);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = `rgba(255, 248, 232, ${(flash * 0.92).toFixed(3)})`;
        ctx.lineWidth = 1.6 * flash;
        ctx.beginPath();
        ctx.moveTo(-flashLen, 0);
        ctx.lineTo(flashLen, 0);
        ctx.stroke();

        ctx.strokeStyle = `rgba(110, 255, 115, ${(flash * 0.34).toFixed(3)})`;
        ctx.lineWidth = 4.5 * flash;
        ctx.beginPath();
        ctx.moveTo(-flashLen * 0.88, 0);
        ctx.lineTo(flashLen * 0.88, 0);
        ctx.stroke();
        ctx.restore();
      }

      if (activeHalfW > 0.35) {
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

        // Subtle outer drop-lip shadow so torn armor sits above the cavity
        ctx.save();
        buildFissurePath();
        ctx.strokeStyle = "rgba(0, 0, 0, 0.88)";
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.restore();

        // 2. Clipped recessed hardware cavity revealing world-locked NERV guts texture
        ctx.save();
        buildFissurePath();
        ctx.fillStyle = "#040406";
        ctx.fill();
        ctx.clip();

        if (gutsPattern) {
          // Lock the hardware pattern to screen-space coordinates so circuitry & cables
          // stay physically anchored beneath the webpage rather than rotating with the cut!
          ctx.save();
          ctx.rotate(-cut.angle);
          ctx.translate(-cut.x, -cut.y);

          const scale = 0.62;
          if (typeof DOMMatrix !== "undefined" && typeof gutsPattern.setTransform === "function") {
            gutsPattern.setTransform(new DOMMatrix().scale(scale, scale));
          }
          ctx.fillStyle = gutsPattern;
          const bound = activeHalfLen + activeHalfW + 12;
          ctx.fillRect(cut.x - bound, cut.y - bound, bound * 2, bound * 2);
          ctx.restore();
        }

        // Subtle warm internal glow from freshly seared edges illuminating exposed circuitry
        if (heat > 0.04) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const innerGlow = ctx.createRadialGradient(
            0,
            0,
            1,
            0,
            0,
            Math.max(activeHalfLen * 0.85, 24),
          );
          innerGlow.addColorStop(0, `rgba(255, 130, 36, ${(heat * 0.24).toFixed(3)})`);
          innerGlow.addColorStop(0.65, `rgba(255, 88, 12, ${(heat * 0.1).toFixed(3)})`);
          innerGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = innerGlow;
          ctx.fillRect(
            -activeHalfLen - 4,
            -activeHalfW - 4,
            activeHalfLen * 2 + 8,
            activeHalfW * 2 + 8,
          );
          ctx.restore();
        }

        // Deep 3D recessed ambient occlusion shadow cast by the torn armor overhangs
        const depthShadow = ctx.createLinearGradient(0, -activeHalfW, 0, activeHalfW);
        depthShadow.addColorStop(0, "rgba(0, 0, 0, 0.94)");
        depthShadow.addColorStop(0.24, "rgba(0, 0, 0, 0.28)");
        depthShadow.addColorStop(0.5, "rgba(0, 0, 0, 0.04)");
        depthShadow.addColorStop(0.78, "rgba(0, 0, 0, 0.32)");
        depthShadow.addColorStop(1, "rgba(0, 0, 0, 0.94)");
        ctx.fillStyle = depthShadow;
        ctx.fillRect(
          -activeHalfLen - 2,
          -activeHalfW - 2,
          activeHalfLen * 2 + 4,
          activeHalfW * 2 + 4,
        );

        // Tip-end vignette occlusion so corners fade naturally into pitch-black steel
        const endShadow = ctx.createLinearGradient(-activeHalfLen, 0, activeHalfLen, 0);
        endShadow.addColorStop(0, "rgba(0, 0, 0, 0.85)");
        endShadow.addColorStop(0.16, "rgba(0, 0, 0, 0)");
        endShadow.addColorStop(0.84, "rgba(0, 0, 0, 0)");
        endShadow.addColorStop(1, "rgba(0, 0, 0, 0.85)");
        ctx.fillStyle = endShadow;
        ctx.fillRect(
          -activeHalfLen - 2,
          -activeHalfW - 2,
          activeHalfLen * 2 + 4,
          activeHalfW * 2 + 4,
        );

        // Occasional hairline electrical micro-arc snapping between exposed leads
        const sec = now / 1000;
        if (openFactor > 0.45) {
          for (const a of cut.arcs) {
            const trigger = Math.sin(sec * a.freq + a.phase) * Math.sin(sec * 13.7 + a.phase * 2.1);
            if (trigger > 0.58) {
              const ax = a.uFrac * activeHalfLen;
              const yTop = -activeHalfW * 0.65;
              const yBot = activeHalfW * 0.65;
              const j1x = ax + (Math.random() - 0.5) * 9;
              const j2x = ax + (Math.random() - 0.5) * 9;

              ctx.save();
              ctx.globalCompositeOperation = "lighter";
              ctx.strokeStyle = "rgba(185, 240, 255, 0.85)";
              ctx.lineWidth = 0.85;
              ctx.beginPath();
              ctx.moveTo(ax, yTop);
              ctx.lineTo(j1x, -activeHalfW * 0.18);
              ctx.lineTo(j2x, activeHalfW * 0.22);
              ctx.lineTo(ax + (Math.random() - 0.5) * 4, yBot);
              ctx.stroke();
              ctx.restore();
            }
          }
        }

        // Screen-space horizontal CRT scanline raster inside the cavity so it blends into the monitor
        ctx.save();
        ctx.rotate(-cut.angle);
        ctx.translate(-cut.x, -cut.y);
        ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
        const boundY = activeHalfLen + activeHalfW + 8;
        const startY = Math.floor((cut.y - boundY) / 3) * 3;
        const endY = Math.ceil(cut.y + boundY);
        for (let sy = startY; sy <= endY; sy += 3) {
          ctx.fillRect(cut.x - boundY, sy, boundY * 2, 1);
        }
        ctx.restore();

        ctx.restore();

        // 3. Sheared brushed-gunmetal bevel rim fading cleanly to zero at the needle tips
        const rimAlpha = Math.min(1, openFactor * 1.9);
        const rimGrad = ctx.createLinearGradient(-activeHalfLen, 0, activeHalfLen, 0);
        rimGrad.addColorStop(0, "rgba(74, 70, 88, 0)");
        rimGrad.addColorStop(0.18, `rgba(82, 78, 96, ${(0.82 * rimAlpha).toFixed(3)})`);
        rimGrad.addColorStop(0.5, `rgba(98, 94, 114, ${(0.9 * rimAlpha).toFixed(3)})`);
        rimGrad.addColorStop(0.82, `rgba(82, 78, 96, ${(0.82 * rimAlpha).toFixed(3)})`);
        rimGrad.addColorStop(1, "rgba(74, 70, 88, 0)");
        buildFissurePath();
        ctx.strokeStyle = rimGrad;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Crisp upper specular highlight catching ambient monitor light
        const hiGrad = ctx.createLinearGradient(-activeHalfLen, 0, activeHalfLen, 0);
        hiGrad.addColorStop(0, "rgba(176, 174, 198, 0)");
        hiGrad.addColorStop(0.25, `rgba(176, 174, 198, ${(0.34 * rimAlpha).toFixed(3)})`);
        hiGrad.addColorStop(0.75, `rgba(176, 174, 198, ${(0.34 * rimAlpha).toFixed(3)})`);
        hiGrad.addColorStop(1, "rgba(176, 174, 198, 0)");
        ctx.beginPath();
        for (let i = 1; i < segs; i++) {
          const u = -activeHalfLen + (i / segs) * (activeHalfLen * 2);
          const uy = -cut.upperProfile[i]! * activeHalfW - 0.5;
          if (i === 1) ctx.moveTo(u, uy);
          else ctx.lineTo(u, uy);
        }
        ctx.strokeStyle = hiGrad;
        ctx.lineWidth = 0.7;
        ctx.stroke();

        // Cooling seared-metal rim glow right after the slice (fades smoothly to the tips)
        if (heat > 0.03) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const heatColor = `rgba(255, ${Math.round(98 + heat * 128)}, ${Math.round(heat * 52)}, ${(heat * 0.85).toFixed(3)})`;
          const heatGrad = ctx.createLinearGradient(-activeHalfLen, 0, activeHalfLen, 0);
          heatGrad.addColorStop(0, "rgba(255, 98, 0, 0)");
          heatGrad.addColorStop(0.14, heatColor);
          heatGrad.addColorStop(0.86, heatColor);
          heatGrad.addColorStop(1, "rgba(255, 98, 0, 0)");
          buildFissurePath();
          ctx.strokeStyle = heatGrad;
          ctx.lineWidth = 0.85 + heat * 0.65;
          ctx.stroke();
          ctx.restore();
        }

        // Subtle cooling hairline seam shimmer as the sheet metal seals shut
        if (t >= 0.68 && openFactor < 0.45) {
          const seamGlow = (1 - openFactor / 0.45) * Math.sin(((t - 0.68) / 0.32) * Math.PI);
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.strokeStyle = `rgba(255, 132, 36, ${(seamGlow * 0.55).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-activeHalfLen, 0);
          ctx.lineTo(activeHalfLen, 0);
          ctx.stroke();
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

        while (trail.length > 0 && now - trail[0]!.bornAt > 110) {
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

        // Subtle razor-thin plasma trail on rapid sweeps
        if (trail.length >= 2) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.lineCap = "round";
          for (let i = 1; i < trail.length; i++) {
            const p0 = trail[i - 1]!;
            const p1 = trail[i]!;
            const ageFrac = 1 - (now - p1.bornAt) / 110;
            if (ageFrac <= 0) continue;
            const segDist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
            if (segDist < 2 || segDist > 260) continue;

            ctx.strokeStyle = p1.hot
              ? `rgba(255, 130, 36, ${(ageFrac * 0.4).toFixed(3)})`
              : `rgba(105, 255, 92, ${(ageFrac * 0.34).toFixed(3)})`;
            ctx.lineWidth = Math.max(0.6, ageFrac * 1.9);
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
            const sy = sp.y + sp.vy * ageSec + 340 * ageSec * ageSec;
            const prevSec = Math.max(0, ageSec - 0.018);
            const px = sp.x + sp.vx * prevSec;
            const py = sp.y + sp.vy * prevSec + 340 * prevSec * prevSec;

            ctx.strokeStyle = sp.color;
            ctx.globalAlpha = clamp(lifeFrac, 0, 1);
            ctx.lineWidth = Math.max(0.65, lifeFrac * 1.3);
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

      // No cut over controls, nor over article text, where a press starts a selection.
      const overInteractive = Boolean(
        (e.target as HTMLElement | null)?.closest(`${INTERACTIVE_SELECTOR}, .blog-prose`),
      );
      if (overInteractive) {
        return;
      }

      const cut = createWireCut(e.clientX, e.clientY, combo, now);
      cuts.push(cut);
      if (cuts.length > 5) cuts.shift();

      const sparkPalette = ["#fff4d6", "#ff8d29", "#ff5900", "#c8ebff"];
      const cosA = Math.cos(cut.angle);
      const sinA = Math.sin(cut.angle);
      for (let i = 0; i < 11; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        const speed = 90 + Math.random() * 230;
        const spread = (Math.random() - 0.5) * 0.85;
        const a = Math.atan2(sinA * dir, cosA * dir) + spread;
        sparks.push({
          x: e.clientX + (Math.random() - 0.5) * 28,
          y: e.clientY + (Math.random() - 0.5) * 8,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 60,
          bornAt: now,
          lifeMs: 210 + Math.random() * 270,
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
        <div class="katana-cursor__blade">
          <img
            class="katana-cursor__sprite"
            src={spriteUrl}
            // The system cursor is hidden only once its replacement has arrived.
            onLoad={() => document.documentElement.classList.add("katana-active")}
            alt=""
            width={64}
            height={64}
            draggable={false}
          />
          {/* Sub-pixel aligned SVG energy pulse along the sprite's exact fuller conduit */}
          <svg class="katana-cursor__fx" viewBox="0 0 128 128" fill="none">
            <g class="katana-cursor__reticle">
              <path d="M1.5 13 V1.5 H13" stroke="#ff6a00" stroke-width="1.8" />
            </g>
            <path
              class="katana-cursor__pulse"
              d="M78 86 Q43 53.5 14 21"
              stroke="#eaffd0"
              stroke-width="2.1"
              stroke-dasharray="11 84"
              stroke-linecap="round"
            />
          </svg>
        </div>
      </div>
    </Show>
  );
}
