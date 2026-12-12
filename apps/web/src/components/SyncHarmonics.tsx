import { onCleanup, onMount } from "solid-js";

export interface SyncHarmonicsProps {
  roaring: boolean;
  syncRatio: number;
}

interface RibbonSpec {
  stroke: string;
  glow: string;
  phaseOffset: number;
  freqScale: number;
  ampScale: number;
  speed: number;
}

const RIBBONS: RibbonSpec[] = [
  {
    stroke: "rgba(232, 54, 138, 0.72)",
    glow: "rgba(210, 24, 98, 0.24)",
    phaseOffset: 0.0,
    freqScale: 1.0,
    ampScale: 1.0,
    speed: 1.05,
  },
  {
    stroke: "rgba(74, 136, 255, 0.74)",
    glow: "rgba(38, 92, 235, 0.24)",
    phaseOffset: 0.95,
    freqScale: 1.06,
    ampScale: 0.94,
    speed: 0.92,
  },
  {
    stroke: "rgba(96, 238, 58, 0.76)",
    glow: "rgba(62, 198, 28, 0.24)",
    phaseOffset: 1.9,
    freqScale: 0.96,
    ampScale: 0.98,
    speed: 1.15,
  },
];

/**
 * Evangelion-inspired A10 neural harmonics synchronization display:
 * 3 overlapping additive-blended hexagonal-mesh sine ribbons framed by
 * red scientific calibration scales and a live tracking reticle.
 */
export function SyncHarmonics(props: SyncHarmonicsProps) {
  let canvasRef: HTMLCanvasElement | undefined;

  onMount(() => {
    const canvas = canvasRef;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 260;
    let height = 132;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(180, Math.floor(rect.width));
      height = Math.max(100, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let rafId = 0;
    let simTime = 0;
    let lastNow = performance.now();

    const drawRibbon = (
      spec: RibbonSpec,
      t: number,
      roaring: boolean,
      topPad: number,
      botPad: number,
    ): number => {
      const plotH = height - topPad - botPad;
      const midY = topPad + plotH * 0.5;
      const baseAmp = plotH * (roaring ? 0.34 : 0.27) * spec.ampScale;
      const halfThick = Math.max(10, plotH * 0.16);
      const phaseConverge = roaring ? 0.28 : 1.0;
      const phase = t * spec.speed + spec.phaseOffset * phaseConverge;
      const k = ((Math.PI * 2.15) / Math.max(width, 1)) * spec.freqScale;

      const waveY = (x: number): number =>
        midY +
        Math.sin(x * k + phase) * baseAmp +
        Math.sin(x * k * 2.0 - phase * 0.65) * (baseAmp * (roaring ? 0.2 : 0.08));

      // 1. Soft translucent glowing ribbon body
      ctx.beginPath();
      const stepX = 6;
      for (let x = 0; x <= width + stepX; x += stepX) {
        const y = waveY(x) - halfThick;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let x = width + stepX; x >= 0; x -= stepX) {
        ctx.lineTo(x, waveY(x) + halfThick);
      }
      ctx.closePath();
      ctx.fillStyle = spec.glow;
      ctx.fill();

      // 2. Curved hexagonal honeycomb mesh mapped directly along the sine ribbon
      const hexR = 3.8;
      const colStep = hexR * 1.5;
      const rowStep = hexR * 1.732;
      const halfRows = Math.max(1, Math.floor((halfThick - hexR * 0.5) / rowStep));

      ctx.beginPath();
      const cols = Math.ceil(width / colStep) + 2;
      for (let col = -1; col < cols; col++) {
        const cx = col * colStep;
        const yOffsetCol = (col & 1) === 0 ? 0 : rowStep * 0.5;
        const centerWave = waveY(cx);
        const centerWaveNext = waveY(cx + hexR);
        const centerWaveHalf = waveY(cx + hexR * 0.5);
        const centerWavePrev = waveY(cx - hexR * 0.5);

        for (let row = -halfRows; row <= halfRows; row++) {
          const v = row * rowStep + yOffsetCol;
          if (Math.abs(v) > halfThick - 1.5) continue;

          // Flat-top hex 6 vertices curved by the local wave height
          const x0 = cx - hexR;
          const y0 = waveY(x0) + v;
          const x1 = cx - hexR * 0.5;
          const y1 = centerWavePrev + v - rowStep * 0.5;
          const x2 = cx + hexR * 0.5;
          const y2 = centerWaveHalf + v - rowStep * 0.5;
          const x3 = cx + hexR;
          const y3 = centerWaveNext + v;
          const y4 = centerWaveHalf + v + rowStep * 0.5;
          const y5 = centerWavePrev + v + rowStep * 0.5;

          // Draw 4 edges per cell (minimizes redundant strokes while keeping full honeycomb)
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x3, y3);
          ctx.lineTo(x2, y4);
          ctx.lineTo(x1, y5);
          ctx.lineTo(x0, y0);

          // Tiny subtle node highlight implied by crisp center alignment
          void centerWave;
        }
      }
      ctx.strokeStyle = spec.stroke;
      ctx.lineWidth = 0.75;
      ctx.stroke();

      return waveY(26);
    };

    const drawFrame = (now: number) => {
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;

      const roaring = props.roaring;
      if (!reducedMotion) {
        simTime += dt * (roaring ? 3.2 : 1.15);
      }

      const topPad = 14;
      const botPad = 18;

      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#020204";
      ctx.fillRect(0, 0, width, height);

      // Top harmonic pulse tick strip
      ctx.fillStyle = "#050508";
      ctx.fillRect(0, 0, width, topPad - 2);
      const tickColors = ["#39ff14", "#4a88ff", "#e8368a", "#ff6a00"];
      const tickSpacing = 14;
      for (let x = 6, idx = 0; x < width - 4; x += tickSpacing, idx++) {
        const pulse = Math.sin(simTime * 2.4 + idx * 0.7);
        ctx.fillStyle = tickColors[idx % tickColors.length]!;
        ctx.globalAlpha = 0.35 + (pulse * 0.5 + 0.5) * 0.55;
        ctx.fillRect(x, 3, 1.5, 6);
        ctx.fillRect(x + 3.5, 3, 1, 6);
      }
      ctx.globalAlpha = 1;

      // Top & bottom red calibration hairlines
      ctx.strokeStyle = "rgba(225, 36, 36, 0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, topPad - 1.5);
      ctx.lineTo(width, topPad - 1.5);
      ctx.moveTo(0, height - botPad + 0.5);
      ctx.lineTo(width, height - botPad + 0.5);
      ctx.stroke();

      // Additive CRT phosphor ribbons
      ctx.globalCompositeOperation = "lighter";
      let trackY = height * 0.5;
      for (let i = 0; i < RIBBONS.length; i++) {
        const yVal = drawRibbon(RIBBONS[i]!, simTime, roaring, topPad, botPad);
        if (i === 0) trackY = yVal;
      }

      // Red scientific axis overlay + live pointer reticle on left
      ctx.globalCompositeOperation = "source-over";
      const axisX = 24;
      ctx.strokeStyle = "rgba(235, 42, 34, 0.72)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(axisX, topPad);
      ctx.lineTo(axisX, height - botPad);
      ctx.stroke();

      // Vertical scale ticks
      const vTicks = 6;
      const plotH = height - topPad - botPad;
      ctx.fillStyle = "rgba(235, 58, 42, 0.85)";
      ctx.font = "7px ui-monospace, monospace";
      ctx.textAlign = "left";
      for (let i = 0; i <= vTicks; i++) {
        const ty = topPad + (i / vTicks) * plotH;
        ctx.beginPath();
        ctx.moveTo(axisX - 3, ty);
        ctx.lineTo(axisX + 3, ty);
        ctx.stroke();
      }

      // Tracking reticle box + glowing orange pointer triangle
      const boxY = Math.max(topPad + 10, Math.min(height - botPad - 10, trackY));
      ctx.strokeStyle = "rgba(235, 42, 34, 0.85)";
      ctx.strokeRect(axisX - 14, boxY - 10, 22, 20);
      ctx.fillStyle = "#ff7300";
      ctx.beginPath();
      ctx.moveTo(axisX - 11, boxY - 3);
      ctx.lineTo(axisX - 6, boxY);
      ctx.lineTo(axisX - 11, boxY + 3);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(axisX - 5, boxY);
      ctx.lineTo(axisX + 6, boxY);
      ctx.strokeStyle = "#ff7300";
      ctx.stroke();

      // Bottom horizontal axis ticks & numbers (-50 .. +0.0 .. +50)
      const labels = ["-50", "-30", "-10", "+0.0", "+10", "+30", "+50"];
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(235, 58, 42, 0.9)";
      ctx.strokeStyle = "rgba(235, 42, 34, 0.7)";
      for (let i = 0; i < labels.length; i++) {
        const lx = 22 + (i / (labels.length - 1)) * (width - 36);
        ctx.beginPath();
        ctx.moveTo(lx, height - botPad);
        ctx.lineTo(lx, height - botPad + 4);
        ctx.stroke();
        ctx.fillText(labels[i]!, lx, height - 4);
      }

      // Bottom amber telemetry readout bar
      ctx.textAlign = "right";
      ctx.fillStyle = roaring ? "#ff3b2e" : "#ffb833";
      ctx.font = "700 8px ui-monospace, monospace";
      const statusText = roaring
        ? `| SYNC OVERDRIVE : ${props.syncRatio.toFixed(1)}% |`
        : `| HARMONICS LINK : ${props.syncRatio.toFixed(1)}% |`;
      ctx.fillText(statusText, width - 6, height - botPad - 4);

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
