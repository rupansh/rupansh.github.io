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

interface CutWire {
  color: string;
  offsetY: number;
  thickness: number;
  severed: boolean;
  gapX: number;
  sag: number;
  phase: number;
}

interface WireCut {
  x: number;
  y: number;
  angle: number;
  halfLen: number;
  maxHalfW: number;
  bornAt: number;
  lifeMs: number;
  upperJags: number[];
  lowerJags: number[];
  wires: CutWire[];
  combo: number;
}

const WIRE_COLORS = ["#ff6a00", "#7834ff", "#39ff14", "#e6192e", "#d98f3a", "#24e5ff"];
const INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, [role="button"], .crt-win__bar, .skill-chip';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function createWireCut(x: number, y: number, combo: number, now: number): WireCut {
  const baseAngles = [-0.42, 0.48, -0.14];
  const baseAngle = baseAngles[combo % baseAngles.length]!;
  const angle = baseAngle + (Math.random() - 0.5) * 0.16;
  const halfLen = 78 + Math.random() * 28 + Math.min(combo, 3) * 8;
  const maxHalfW = 13 + Math.random() * 5;

  const segments = 8;
  const upperJags: number[] = [];
  const lowerJags: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const bell = Math.sin(t * Math.PI);
    upperJags.push(bell * (0.78 + Math.random() * 0.44));
    lowerJags.push(bell * (0.78 + Math.random() * 0.44));
  }

  const wireCount = 6;
  const wires: CutWire[] = [];
  for (let i = 0; i < wireCount; i++) {
    const frac = (i / (wireCount - 1)) * 2 - 1;
    wires.push({
      color: WIRE_COLORS[i % WIRE_COLORS.length]!,
      offsetY: frac * (maxHalfW * 0.68),
      thickness: i % 2 === 0 ? 2.2 : 1.5,
      severed: i === 1 || i === 3 || (i === 4 && Math.random() > 0.45),
      gapX: (Math.random() - 0.5) * halfLen * 0.65,
      sag: (Math.random() - 0.5) * 7,
      phase: Math.random() * Math.PI * 2,
    });
  }

  return {
    x,
    y,
    angle,
    halfLen,
    maxHalfW,
    bornAt: now,
    lifeMs: 1950,
    upperJags,
    lowerJags,
    wires,
    combo,
  };
}

/**
 * Animated 2D cyber-katana cursor with velocity-reactive blade trail and
 * interactive website-cutting FX that slice open the UI surface to expose
 * live sparking technical wiring harnesses before auto-welding shut.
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

      // Envelope: instant rip open -> hold open exposing wires -> zip-weld shut from outer tips inward
      let openFactor: number;
      let sealFrac = 1; // 1 = full length open, shrinks toward 0 as tips weld shut
      if (t < 0.08) {
        openFactor = t / 0.08;
      } else if (t < 0.68) {
        openFactor = 1;
      } else {
        const healT = (t - 0.68) / 0.32;
        const smoothHeal = healT * healT * (3 - 2 * healT);
        openFactor = 1 - smoothHeal;
        sealFrac = Math.max(0.02, 1 - smoothHeal * 0.92);
      }

      const activeHalfLen = cut.halfLen * sealFrac;
      const activeHalfW = cut.maxHalfW * openFactor;

      ctx.save();
      ctx.translate(cut.x, cut.y);
      ctx.rotate(cut.angle);

      // 1. Initial blinding plasma slash crescent flash (first 160ms)
      if (age < 170) {
        const flashAlpha = 1 - age / 170;
        const flashLen = cut.halfLen * (1.28 + (1 - flashAlpha) * 0.25);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = `rgba(215, 255, 175, ${(flashAlpha * 0.95).toFixed(3)})`;
        ctx.lineWidth = 4.5 * flashAlpha;
        ctx.beginPath();
        ctx.moveTo(-flashLen, 0);
        ctx.quadraticCurveTo(0, -6 * flashAlpha, flashLen, 0);
        ctx.stroke();

        ctx.strokeStyle = `rgba(57, 255, 20, ${(flashAlpha * 0.7).toFixed(3)})`;
        ctx.lineWidth = 11 * flashAlpha;
        ctx.beginPath();
        ctx.moveTo(-flashLen * 0.92, 0);
        ctx.lineTo(flashLen * 0.92, 0);
        ctx.stroke();
        ctx.restore();
      }

      if (activeHalfW > 0.6) {
        // Build jagged torn armor cavity polygon
        const segs = cut.upperJags.length - 1;
        const buildTearPath = () => {
          ctx.beginPath();
          for (let i = 0; i <= segs; i++) {
            const u = -activeHalfLen + (i / segs) * (activeHalfLen * 2);
            const uy = -cut.upperJags[i]! * activeHalfW;
            if (i === 0) ctx.moveTo(u, 0);
            else if (i === segs) ctx.lineTo(u, 0);
            else ctx.lineTo(u, uy);
          }
          for (let i = segs - 1; i >= 1; i--) {
            const u = -activeHalfLen + (i / segs) * (activeHalfLen * 2);
            const ly = cut.lowerJags[i]! * activeHalfW;
            ctx.lineTo(u, ly);
          }
          ctx.closePath();
        };

        // 2. Deep dark hardware bay interior clipped inside the tear
        ctx.save();
        buildTearPath();
        ctx.fillStyle = "#040308";
        ctx.fill();
        ctx.clip();

        // Recessed dark green PCB board traces & copper solder pads inside cavity
        ctx.strokeStyle = "rgba(32, 130, 64, 0.35)";
        ctx.lineWidth = 1;
        for (let px = -cut.halfLen; px <= cut.halfLen; px += 14) {
          ctx.beginPath();
          ctx.moveTo(px, -cut.maxHalfW);
          ctx.lineTo(px + 4, 0);
          ctx.lineTo(px + 4, cut.maxHalfW);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(218, 165, 68, 0.45)";
        for (let px = -cut.halfLen + 8; px <= cut.halfLen - 8; px += 24) {
          ctx.fillRect(px, -4, 3, 2);
          ctx.fillRect(px + 9, 3, 3, 2);
        }

        // 3. Exposed multi-colored technical wiring harnesses & severed twitching cable ends
        const sec = now / 1000;
        for (const w of cut.wires) {
          if (!w.severed) {
            ctx.strokeStyle = w.color;
            ctx.lineWidth = w.thickness;
            ctx.beginPath();
            ctx.moveTo(-cut.halfLen - 8, w.offsetY);
            ctx.quadraticCurveTo(0, w.offsetY + w.sag, cut.halfLen + 8, w.offsetY);
            ctx.stroke();
          } else {
            const twitch = Math.sin(sec * 24 + w.phase) * 2.2 * openFactor;
            const leftEndX = w.gapX - 7;
            const rightEndX = w.gapX + 7;
            const leftEndY = w.offsetY + twitch;
            const rightEndY = w.offsetY - twitch * 0.8;

            // Left severed cable segment
            ctx.strokeStyle = w.color;
            ctx.lineWidth = w.thickness;
            ctx.beginPath();
            ctx.moveTo(-cut.halfLen - 8, w.offsetY);
            ctx.quadraticCurveTo(leftEndX - 18, w.offsetY + w.sag * 0.6, leftEndX, leftEndY);
            ctx.stroke();

            // Right severed cable segment
            ctx.beginPath();
            ctx.moveTo(cut.halfLen + 8, w.offsetY);
            ctx.quadraticCurveTo(rightEndX + 18, w.offsetY - w.sag * 0.6, rightEndX, rightEndY);
            ctx.stroke();

            // Exposed bare copper wire tips
            ctx.fillStyle = "#ffcb6b";
            ctx.fillRect(leftEndX - 1, leftEndY - 1, 3, 2);
            ctx.fillRect(rightEndX - 2, rightEndY - 1, 3, 2);

            // Live intermittent blue-white / neon electrical short-circuit arc between severed tips
            const arcPulse = Math.sin(sec * 42 + w.phase * 3.1);
            if (arcPulse > 0.35 && openFactor > 0.35) {
              const midX = (leftEndX + rightEndX) * 0.5;
              const midY = (leftEndY + rightEndY) * 0.5 + (Math.random() - 0.5) * 7;
              ctx.strokeStyle = "#dff6ff";
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(leftEndX, leftEndY);
              ctx.lineTo(midX, midY);
              ctx.lineTo(rightEndX, rightEndY);
              ctx.stroke();
            }
          }
        }
        ctx.restore();

        // 4. Molten glowing cut lip along the jagged torn steel armor edge
        const heat = clamp(1 - t * 1.15, 0.15, 1);
        buildTearPath();
        ctx.strokeStyle = `rgba(255, ${Math.round(90 + heat * 120)}, ${Math.round(heat * 35)}, ${(0.88 * Math.min(1, openFactor * 1.6)).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Subtle outer neon plasma seam glow
        ctx.strokeStyle = `rgba(57, 255, 20, ${(0.38 * openFactor).toFixed(3)})`;
        ctx.lineWidth = 3.2;
        ctx.stroke();

        // 5. Self-sealing weld sparks zipping inward from both tips during repair phase
        if (t >= 0.68) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          for (const tipX of [-activeHalfLen, activeHalfLen]) {
            ctx.fillStyle = "#e8ffbf";
            ctx.beginPath();
            ctx.arc(tipX, 0, 2.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "rgba(57, 255, 20, 0.55)";
            ctx.beginPath();
            ctx.arc(tipX, 0, 6.5, 0, Math.PI * 2);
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
        // Decay lean smoothly back to neutral when cursor stops
        tiltDeg *= 0.84;
        if (Math.abs(tiltDeg) < 0.08) tiltDeg = 0;
        cursorEl.style.transform = `translate3d(${curX - 2}px, ${curY - 2}px, 0) rotate(${tiltDeg.toFixed(2)}deg)`;
      }

      const canvas = canvasRef;
      const ctx = canvas?.getContext("2d");
      if (ctx && canvas) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, viewW, viewH);

        // Prune expired items
        while (trail.length > 0 && now - trail[0]!.bornAt > 150) {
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

        // 1. Render tapered neon plasma katana trail on fast motion
        if (trail.length >= 2) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.lineCap = "round";
          for (let i = 1; i < trail.length; i++) {
            const p0 = trail[i - 1]!;
            const p1 = trail[i]!;
            const ageFrac = 1 - (now - p1.bornAt) / 150;
            if (ageFrac <= 0) continue;
            const segDist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
            if (segDist < 1.5 || segDist > 260) continue;

            ctx.strokeStyle = p1.hot
              ? `rgba(255, 118, 20, ${(ageFrac * 0.65).toFixed(3)})`
              : `rgba(57, 255, 20, ${(ageFrac * 0.55).toFixed(3)})`;
            ctx.lineWidth = Math.max(0.8, ageFrac * 3.8);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 2. Render website wire-cut tears
        for (const cut of cuts) {
          drawWireCut(ctx, cut, now);
        }

        // 3. Render molten directional sparks with physics & tail streaks
        if (sparks.length > 0) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          for (const sp of sparks) {
            const ageSec = (now - sp.bornAt) / 1000;
            const lifeFrac = 1 - (now - sp.bornAt) / sp.lifeMs;
            const sx = sp.x + sp.vx * ageSec;
            const sy = sp.y + sp.vy * ageSec + 290 * ageSec * ageSec;
            const prevSec = Math.max(0, ageSec - 0.024);
            const px = sp.x + sp.vx * prevSec;
            const py = sp.y + sp.vy * prevSec + 290 * prevSec * prevSec;

            ctx.strokeStyle = sp.color;
            ctx.globalAlpha = clamp(lifeFrac, 0, 1);
            ctx.lineWidth = Math.max(1, lifeFrac * 2.1);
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
      tiltDeg = clamp(tiltDeg * 0.55 + dx * 0.55, -22, 22);

      const overInteractive = Boolean(
        (e.target as HTMLElement | null)?.closest(INTERACTIVE_SELECTOR),
      );
      setHovering(overInteractive);

      if (speed > 4) {
        trail.push({
          x: curX,
          y: curY,
          bornAt: performance.now(),
          hot: overInteractive || slashDir() !== 0,
        });
        if (trail.length > 18) trail.shift();
      }
      scheduleFrame();
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const now = performance.now();
      if (now - lastClickAt < 520) {
        combo = (combo + 1) % 3;
      } else {
        combo = 0;
      }
      lastClickAt = now;

      const swing: 1 | -1 = combo % 2 === 0 ? 1 : -1;
      setSlashDir(swing);
      if (slashTimer !== undefined) window.clearTimeout(slashTimer);
      slashTimer = window.setTimeout(() => setSlashDir(0), 155);

      const cut = createWireCut(e.clientX, e.clientY, combo, now);
      cuts.push(cut);
      if (cuts.length > 6) cuts.shift();

      // Spawn directional molten sparks bursting along the cut angle
      const sparkPalette = ["#fff3c4", "#ff7a14", "#39ff14", "#ffb833"];
      const cosA = Math.cos(cut.angle);
      const sinA = Math.sin(cut.angle);
      for (let i = 0; i < 16; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        const speed = 90 + Math.random() * 260;
        const spread = (Math.random() - 0.5) * 1.1;
        const a = Math.atan2(sinA * dir, cosA * dir) + spread;
        sparks.push({
          x: e.clientX + (Math.random() - 0.5) * 28,
          y: e.clientY + (Math.random() - 0.5) * 10,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 65,
          bornAt: now,
          lifeMs: 280 + Math.random() * 340,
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
        {/* 2D Animated Cyber-Katana Sprite (kissaki blade tip hotspot at 2,2) */}
        <svg class="katana-cursor__blade" viewBox="0 0 56 56" fill="none">
          <defs>
            <linearGradient
              id="katana-steel"
              x1="2"
              y1="2"
              x2="38"
              y2="38"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stop-color="#f5f1e6" />
              <stop offset="35%" stop-color="#6b6485" />
              <stop offset="100%" stop-color="#1b1828" />
            </linearGradient>
            <linearGradient
              id="katana-edge-grad"
              x1="2"
              y1="2"
              x2="36"
              y2="36"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stop-color="#e8ffc9" />
              <stop offset="45%" stop-color="#39ff14" />
              <stop offset="100%" stop-color="#0f9600" />
            </linearGradient>
          </defs>

          {/* Subtle targeting crosshair flare at blade tip when hovering interactive controls */}
          <g class="katana-cursor__reticle">
            <path d="M1 7 V1 H7" stroke="#ff6a00" stroke-width="1.2" />
            <circle cx="2.5" cy="2.5" r="1.4" fill="#ffb833" />
          </g>

          {/* Curved cyber-katana steel spine (mune) */}
          <path
            d="M2 2 L14 6 L37 29 L33 34 L10 12 Z"
            fill="url(#katana-steel)"
            stroke="#09070f"
            stroke-width="1"
          />

          {/* Mechanical spine cooling notches */}
          <path
            d="M15 9 L17 7 M20 14 L22 12 M25 19 L27 17 M30 24 L32 22"
            stroke="#0c0a14"
            stroke-width="1.3"
          />

          {/* Glowing high-frequency plasma cutting edge (ha) */}
          <path
            class="katana-cursor__plasma"
            d="M2 2 L10 12 L33 34"
            stroke="url(#katana-edge-grad)"
            stroke-width="2.2"
            stroke-linecap="square"
          />

          {/* Traveling animated plasma pulse along the cutting edge */}
          <path
            class="katana-cursor__pulse"
            d="M33 34 L10 12 L2 2"
            stroke="#f5ffe0"
            stroke-width="1.5"
            stroke-dasharray="7 26"
          />

          {/* Cybernetic NERV amber handguard (tsuba) + glowing power core LED */}
          <path
            d="M39 25 L42 28 L29 41 L26 38 Z"
            fill="#ff6a00"
            stroke="#160903"
            stroke-width="1"
          />
          <circle cx="34.5" cy="33.5" r="1.8" fill="#39ff14" class="katana-cursor__led" />

          {/* Unit-01 purple diamond-wrapped hilt (tsuka) */}
          <path
            d="M37 35 L51 49 L47 53 L33 39 Z"
            fill="#6b2cf5"
            stroke="#120926"
            stroke-width="1.1"
          />
          <path
            d="M37 40 L41 36 M40 43 L44 39 M43 46 L47 42 M46 49 L50 45"
            stroke="#140c24"
            stroke-width="1.6"
          />

          {/* Heavy gunmetal pommel cap (kashira) */}
          <path
            d="M50 48 L54 52 L50 55 L46 51 Z"
            fill="#ffb000"
            stroke="#0c0804"
            stroke-width="1"
          />
        </svg>
      </div>
    </Show>
  );
}
