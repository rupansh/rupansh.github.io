import { onCleanup, onMount } from "solid-js";

export interface SyncHarmonicsProps {
  roaring: boolean;
  syncRatio: number;
  onSyncChange?: (pct: number) => void;
}

interface TubeSpec {
  hueR: number;
  hueG: number;
  hueB: number;
  phaseSep: number;
  ampOffset: number;
  yOffset: number;
  speedDelta: number;
}

const TUBES: TubeSpec[] = [
  // Crimson / Magenta
  {
    hueR: 228,
    hueG: 34,
    hueB: 108,
    phaseSep: -1.18,
    ampOffset: 1.05,
    yOffset: -0.06,
    speedDelta: 0.08,
  },
  // Cobalt Blue
  {
    hueR: 52,
    hueG: 108,
    hueB: 245,
    phaseSep: 0.0,
    ampOffset: 0.96,
    yOffset: 0.03,
    speedDelta: 0.0,
  },
  // Lime / Emerald Green
  {
    hueR: 84,
    hueG: 222,
    hueB: 42,
    phaseSep: 1.12,
    ampOffset: 1.0,
    yOffset: 0.05,
    speedDelta: -0.07,
  },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Evangelion-inspired synchronization display:
 * Three 3D cylindrical hexagonal-mesh sine tubes (magenta, cobalt, lime) that
 * slowly converge and overlay into a single luminous silver-white/cobalt tube,
 * framed by red scientific calibration axes and a live tracking reticle.
 */
export function SyncHarmonics(props: SyncHarmonicsProps) {
  let canvasRef: HTMLCanvasElement | undefined;

  onMount(() => {
    const canvas = canvasRef;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 280;
    let height = 148;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(200, Math.floor(rect.width));
      height = Math.max(120, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    let rafId = 0;
    // Resizing clears the canvas. With reduced motion no loop is running to repaint it, so ask for a frame.
    const observer = new ResizeObserver(() => {
      resize();
      if (reducedMotion) rafId = window.requestAnimationFrame(drawFrame);
    });
    observer.observe(canvas);

    let waveTime = 0;
    let cycleTime = 0;
    let currentLock = 0;
    let currentSpeed = 0.85;
    let lastNow = performance.now();
    let lastEmitAt = 0;

    const CYCLE_DURATION = 16.0; // Slow hypnotic convergence -> locked unity -> gentle drift

    const computeTargetLock = (ct: number, roaring: boolean): number => {
      if (roaring) return 0.98;
      const u = (ct % CYCLE_DURATION) / CYCLE_DURATION;
      // 0.00 -> 0.52: slowly overlay from separated tubes into one unified tube
      if (u < 0.52) return smoothstep(0.04, 0.52, u);
      // 0.52 -> 0.78: hold locked together as one silver/cobalt hex tube
      if (u < 0.78) return 1.0;
      // 0.78 -> 1.00: gently drift apart to begin the next synchronization pass
      return 1.0 - smoothstep(0.78, 0.98, u);
    };

    const drawTube = (
      spec: TubeSpec,
      t: number,
      lock: number,
      topPad: number,
      botPad: number,
      axisX: number,
    ): number => {
      const plotH = height - topPad - botPad;
      const midY = topPad + plotH * 0.5;
      const sep = 1 - lock;

      // Interpolate individual tube parameters toward one unified master wave as lock -> 1
      const amp = plotH * 0.31 * lerp(spec.ampOffset, 1.0, lock);
      const yBias = plotH * spec.yOffset * sep;
      const phase = t * (0.95 + spec.speedDelta * sep) + spec.phaseSep * sep;
      const k = (Math.PI * 2.05) / Math.max(width, 1);
      const radius = Math.max(11, plotH * 0.165);

      const evalPoint = (x: number): { y: number; nx: number; ny: number } => {
        const arg = x * k + phase;
        const y = midY + yBias + Math.sin(arg) * amp;
        const dydx = Math.cos(arg) * amp * k;
        const invLen = 1 / Math.hypot(1, dydx);
        // Unit normal perpendicular to curve so tube maintains constant cylindrical thickness
        return { y, nx: -dydx * invLen, ny: invLen };
      };

      // Blend tube colors smoothly from RGB (magenta/blue/green) into luminous silver-white + cobalt spine
      const bodyR = Math.round(lerp(spec.hueR, 92, lock));
      const bodyG = Math.round(lerp(spec.hueG, 132, lock));
      const bodyB = Math.round(lerp(spec.hueB, 255, lock));

      const wireR = Math.round(lerp(Math.min(255, spec.hueR + 85), 236, lock));
      const wireG = Math.round(lerp(Math.min(255, spec.hueG + 85), 244, lock));
      const wireB = Math.round(lerp(Math.min(255, spec.hueB + 85), 255, lock));

      // 1. Soft translucent colored cylindrical halo sheath
      const sampleStep = 6;
      const upper: Array<[number, number]> = [];
      const lower: Array<[number, number]> = [];
      const haloR = radius * 1.18;
      for (let x = -14; x <= width + 14; x += sampleStep) {
        const p = evalPoint(x);
        upper.push([x + p.nx * -haloR, p.y + p.ny * -haloR]);
        lower.push([x + p.nx * haloR, p.y + p.ny * haloR]);
      }

      ctx.beginPath();
      for (let i = 0; i < upper.length; i++) {
        const pt = upper[i]!;
        if (i === 0) ctx.moveTo(pt[0], pt[1]);
        else ctx.lineTo(pt[0], pt[1]);
      }
      for (let i = lower.length - 1; i >= 0; i--) {
        const pt = lower[i]!;
        ctx.lineTo(pt[0], pt[1]);
      }
      ctx.closePath();
      const sheathAlpha = lerp(0.24, 0.14, lock);
      ctx.fillStyle = `rgba(${bodyR}, ${bodyG}, ${bodyB}, ${sheathAlpha.toFixed(3)})`;
      ctx.fill();

      // 2. Bright inner cylindrical spine core (gives the blue-tinted translucent core in Frame 2)
      const coreR = radius * 0.56;
      ctx.beginPath();
      for (let x = -14; x <= width + 14; x += sampleStep) {
        const p = evalPoint(x);
        const cx = x + p.nx * -coreR;
        const cy = p.y + p.ny * -coreR;
        if (x === -14) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      }
      for (let x = width + 14; x >= -14; x -= sampleStep) {
        const p = evalPoint(x);
        ctx.lineTo(x + p.nx * coreR, p.y + p.ny * coreR);
      }
      ctx.closePath();
      const coreAlpha = lerp(0.16, 0.18, lock);
      ctx.fillStyle = `rgba(${bodyR}, ${bodyG}, ${bodyB}, ${coreAlpha.toFixed(3)})`;
      ctx.fill();

      // 3. True 3D cylindrical-projected hexagonal mesh wrapped around the tube
      // Using cylindrical angle phi in [-0.46pi, +0.46pi], offset = R * sin(phi) creates
      // authentic foreshortened hexagons near the top & bottom silhouettes of the tube!
      const uStep = 5.4; // Longitudinal hex column spacing along X
      const hexHalfU = uStep * 0.66;
      const phiBands = 7; // Number of visible hex rows around front of cylinder
      const phiMin = -Math.PI * 0.45;
      const phiMax = Math.PI * 0.45;
      const dPhi = (phiMax - phiMin) / phiBands;

      // Every row in a hex column shares the same four positions on the wave.
      const radial = (row: number) => Math.sin(phiMin + row * dPhi * 0.5) * radius;
      const offsets = Array.from({ length: 2 * phiBands + 1 }, (_, row) => radial(row));

      ctx.beginPath();
      const totalCols = Math.ceil((width + 24) / uStep);
      for (let col = -1; col <= totalCols; col++) {
        const cx = col * uStep - 8;
        const left = evalPoint(cx - hexHalfU);
        const right = evalPoint(cx + hexHalfU);
        const a = evalPoint(cx - hexHalfU * 0.5);
        const b = evalPoint(cx + hexHalfU * 0.5);

        for (let row = col & 1; row + 2 < offsets.length; row += 2) {
          const top = offsets[row]!;
          const mid = offsets[row + 1]!;
          const bottom = offsets[row + 2]!;
          ctx.moveTo(cx - hexHalfU + left.nx * mid, left.y + left.ny * mid);
          ctx.lineTo(cx - hexHalfU * 0.5 + a.nx * top, a.y + a.ny * top);
          ctx.lineTo(cx + hexHalfU * 0.5 + b.nx * top, b.y + b.ny * top);
          ctx.lineTo(cx + hexHalfU + right.nx * mid, right.y + right.ny * mid);
          ctx.lineTo(cx + hexHalfU * 0.5 + b.nx * bottom, b.y + b.ny * bottom);
          ctx.lineTo(cx - hexHalfU * 0.5 + a.nx * bottom, a.y + a.ny * bottom);
          ctx.closePath();
        }
      }

      const wireAlpha = lerp(0.68, 0.42, lock);
      ctx.strokeStyle = `rgba(${wireR}, ${wireG}, ${wireB}, ${wireAlpha.toFixed(3)})`;
      ctx.lineWidth = lerp(0.7, 0.85, lock);
      ctx.stroke();

      return evalPoint(axisX).y;
    };

    const drawFrame = (now: number) => {
      if (!reducedMotion && now - lastNow < 32) {
        rafId = window.requestAnimationFrame(drawFrame);
        return;
      }
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;

      const roaring = props.roaring;
      if (!reducedMotion) {
        const targetSpeed = roaring ? 11.5 : 0.85;
        const speedRate = roaring ? 5.5 : 2.0;
        currentSpeed += (targetSpeed - currentSpeed) * (1 - Math.exp(-dt * speedRate));
        waveTime += dt * currentSpeed;
        if (!roaring) {
          cycleTime += dt;
        }
        const targetLock = computeTargetLock(cycleTime, roaring);
        const lockRate = roaring ? 2.6 : 1.35;
        currentLock += (targetLock - currentLock) * (1 - Math.exp(-dt * lockRate));
      }

      const lock = currentLock;
      const topPad = 14;
      const botPad = 18;
      const axisX = 28;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#010103";
      ctx.fillRect(0, 0, width, height);

      // Top RGB harmonic tick strip (alternating tall/short green, blue, red hairlines)
      const tickPalette = ["#2ee634", "#2858ff", "#e02028"];
      for (let x = 5, idx = 0; x < width - 4; x += 7, idx++) {
        const color = tickPalette[idx % tickPalette.length]!;
        const tall = idx % 3 === 0 ? 9 : 5;
        const pulse = 0.45 + 0.5 * (Math.sin(waveTime * 2.1 + idx * 0.55) * 0.5 + 0.5);
        ctx.fillStyle = color;
        ctx.globalAlpha = pulse;
        ctx.fillRect(x, 11 - tall, 1.25, tall);
      }
      ctx.globalAlpha = 1;

      // Double red horizontal calibration rails (top & bottom)
      ctx.strokeStyle = "rgba(218, 28, 28, 0.72)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, topPad - 2.5);
      ctx.lineTo(width, topPad - 2.5);
      ctx.moveTo(0, topPad - 0.5);
      ctx.lineTo(width, topPad - 0.5);
      ctx.moveTo(0, height - botPad + 0.5);
      ctx.lineTo(width, height - botPad + 0.5);
      ctx.moveTo(0, height - botPad + 2.5);
      ctx.lineTo(width, height - botPad + 2.5);
      ctx.stroke();

      // Additive 3D cylindrical hex-mesh tubes (RGB -> merges into glowing white/cobalt single tube!)
      ctx.globalCompositeOperation = "lighter";
      let avgY = height * 0.5;
      for (let i = 0; i < TUBES.length; i++) {
        const yVal = drawTube(TUBES[i]!, waveTime, lock, topPad, botPad, axisX);
        avgY = i === 0 ? yVal : (avgY * i + yVal) / (i + 1);
      }

      // Red scientific calibration axes + tracking reticle overlay
      ctx.globalCompositeOperation = "source-over";
      const plotH = height - topPad - botPad;
      const midY = topPad + plotH * 0.5;

      // Double vertical red axis
      ctx.strokeStyle = "rgba(225, 34, 28, 0.76)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(axisX, topPad - 2);
      ctx.lineTo(axisX, height - botPad + 2);
      ctx.moveTo(axisX + 4, topPad - 2);
      ctx.lineTo(axisX + 4, height - botPad + 2);
      ctx.stroke();

      // Vertical numeric ticks (+6.0 .. +0.0 .. -6.0)
      const vLabels = ["+6.0", "+4.0", "+2.0", "+0.0", "-2.0", "-4.0", "-6.0"];
      ctx.font = "7px ui-monospace, monospace";
      ctx.fillStyle = "rgba(235, 52, 36, 0.92)";
      ctx.textAlign = "left";
      for (let i = 0; i < vLabels.length; i++) {
        const ty = topPad + (i / (vLabels.length - 1)) * plotH;
        ctx.beginPath();
        ctx.moveTo(axisX - 4, ty);
        ctx.lineTo(axisX + 6, ty);
        ctx.stroke();
        ctx.fillText(vLabels[i]!, axisX + 8, ty + 2.5);
      }

      // Reticle box + orange pointer smoothly locks onto +0.0 as tubes merge into one!
      const reticleY = lerp(
        Math.max(topPad + 12, Math.min(height - botPad - 12, avgY)),
        midY,
        lock * 0.85,
      );
      ctx.strokeStyle = "rgba(235, 36, 28, 0.88)";
      ctx.strokeRect(axisX - 16, reticleY - 12, 22, 24);
      ctx.fillStyle = "#ff6a00";
      ctx.beginPath();
      ctx.moveTo(axisX - 13, reticleY - 3.5);
      ctx.lineTo(axisX - 8, reticleY);
      ctx.lineTo(axisX - 13, reticleY + 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#ff6a00";
      ctx.beginPath();
      ctx.moveTo(axisX - 7, reticleY);
      ctx.lineTo(axisX + 4, reticleY);
      ctx.stroke();

      // Bottom horizontal T-ticks & scale (-50 .. +0.0 .. +50)
      const hLabels = ["-50", "-30", "-10", "+0.0", "+10", "+30", "+50"];
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(235, 52, 36, 0.9)";
      ctx.strokeStyle = "rgba(225, 34, 28, 0.78)";
      for (let i = 0; i < hLabels.length; i++) {
        const lx = 26 + (i / (hLabels.length - 1)) * (width - 42);
        ctx.beginPath();
        ctx.moveTo(lx - 3, height - botPad + 4.5);
        ctx.lineTo(lx + 3, height - botPad + 4.5);
        ctx.moveTo(lx, height - botPad + 4.5);
        ctx.lineTo(lx, height - botPad + 8.5);
        ctx.stroke();
        ctx.fillText(hLabels[i]!, lx, height - 2);
      }

      // Bottom-right amber Evangelion-style dual caption
      ctx.textAlign = "right";
      ctx.font = "700 7.5px ui-monospace, monospace";
      ctx.fillStyle = roaring ? "#ff4030" : "#e59e30";
      const convergedPct = Number(lerp(74.2, 99.8, lock).toFixed(1));
      if (props.onSyncChange && now - lastEmitAt > 100) {
        lastEmitAt = now;
        props.onSyncChange(convergedPct);
      }
      const displayPct = props.syncRatio;
      ctx.fillText(`| SUBJECT : RUPANSH SEKAR // TEST-01 |`, width - 6, height - botPad - 13);
      ctx.fillText(
        `| HARMONICS LINKUP : SYNC ${displayPct.toFixed(1)}% |`,
        width - 6,
        height - botPad - 4,
      );

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);

    onCleanup(() => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    });
  });

  return <canvas ref={canvasRef} class="sync-harmonics-canvas" aria-hidden="true" />;
}
