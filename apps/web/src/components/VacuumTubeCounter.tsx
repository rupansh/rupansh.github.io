import { createSignal, For, onCleanup, onMount } from "solid-js";
import { getCachedVisitorSnapshot, subscribeVisitors } from "../lib/worker-client.ts";

const DIGIT_SLOTS = 6;

function formatDigits(count: number | null): string[] {
  if (count === null) {
    return Array.from({ length: DIGIT_SLOTS }, () => "-");
  }
  return String(Math.max(0, Math.floor(count)))
    .padStart(DIGIT_SLOTS, "0")
    .slice(-DIGIT_SLOTS)
    .split("");
}

export function VacuumTubeCounter() {
  const cached = getCachedVisitorSnapshot();
  const [total, setTotal] = createSignal<number | null>(cached?.total ?? null);
  const [active, setActive] = createSignal<number>(cached?.active ?? 1);

  onMount(() => {
    const unsubscribe = subscribeVisitors((snap) => {
      setTotal(snap.total);
      setActive(snap.active);
    });
    onCleanup(unsubscribe);
  });

  return (
    <div
      class="vacuum-counter"
      title={`Total visitors: ${total() ?? "syncing"} | Online now: ${active()}`}
      aria-label={`Visitor count: ${total() ?? "loading"}`}
    >
      {/* Shared SVG gradients, glow filter, and fine hex anode mesh for all 6 IN-14 tubes */}
      <svg class="nixie-defs" aria-hidden="true" width="0" height="0">
        <defs>
          <radialGradient id="nixie-plasma" cx="50%" cy="52%" r="52%">
            <stop offset="0%" stop-color="#ffb038" stop-opacity="0.72" />
            <stop offset="42%" stop-color="#ff5a00" stop-opacity="0.36" />
            <stop offset="78%" stop-color="#6b1500" stop-opacity="0.16" />
            <stop offset="100%" stop-color="#050201" stop-opacity="0" />
          </radialGradient>

          <radialGradient id="nixie-mercury" cx="50%" cy="94%" r="48%">
            <stop offset="0%" stop-color="#7c5cff" stop-opacity="0.46" />
            <stop offset="55%" stop-color="#3c2299" stop-opacity="0.16" />
            <stop offset="100%" stop-color="#000000" stop-opacity="0" />
          </radialGradient>

          <linearGradient id="nixie-glass-body" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.34" />
            <stop offset="14%" stop-color="#ffe7cc" stop-opacity="0.14" />
            <stop offset="28%" stop-color="#080402" stop-opacity="0.2" />
            <stop offset="76%" stop-color="#0a0503" stop-opacity="0.28" />
            <stop offset="90%" stop-color="#ffbe7a" stop-opacity="0.2" />
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0.26" />
          </linearGradient>

          <linearGradient id="nixie-socket-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#2c221a" />
            <stop offset="24%" stop-color="#5a4533" />
            <stop offset="52%" stop-color="#261c14" />
            <stop offset="82%" stop-color="#473527" />
            <stop offset="100%" stop-color="#140e0a" />
          </linearGradient>

          <linearGradient id="nixie-brass" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#e3b662" />
            <stop offset="60%" stop-color="#9e7128" />
            <stop offset="100%" stop-color="#4d340e" />
          </linearGradient>

          <pattern id="nixie-hex-mesh" width="6" height="5.2" patternUnits="userSpaceOnUse">
            <path
              d="M0 2.6 L1.5 0 L4.5 0 L6 2.6 L4.5 5.2 L1.5 5.2 Z"
              fill="none"
              stroke="#140c08"
              stroke-opacity="0.58"
              stroke-width="0.65"
            />
          </pattern>

          <filter id="nixie-glow" x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur stdDeviation="1.6" result="blur1" />
            <feGaussianBlur stdDeviation="3.4" result="blur2" />
            <feMerge>
              <feMergeNode in="blur2" />
              <feMergeNode in="blur1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <clipPath id="nixie-bulb-clip">
            <path d="M5 18 C5 8 11 5 19 5 C27 5 33 8 33 18 L33 52 L5 52 Z" />
          </clipPath>
        </defs>
      </svg>

      <span class="vacuum-counter__plate">
        <span class="vacuum-counter__label">VISITORS</span>
        <span class="vacuum-counter__sub">IN-14 · 170V</span>
      </span>

      <div class="vacuum-counter__tubes" aria-hidden="true">
        <For each={formatDigits(total())}>
          {(digit, idx) => (
            <span class="nixie-tube" style={{ "--tube-i": idx() }}>
              <svg class="nixie-tube__svg" viewBox="0 0 38 64" fill="none">
                {/* Glass exhaust evacuation tip at crown */}
                <path
                  d="M16.5 6 C16.5 2.5 17.8 1 19 1 C20.2 1 21.5 2.5 21.5 6"
                  fill="rgba(255,235,215,0.22)"
                  stroke="rgba(255,220,185,0.58)"
                  stroke-width="0.9"
                />

                {/* Dark vacuum chamber interior */}
                <path d="M5 18 C5 8 11 5 19 5 C27 5 33 8 33 18 L33 52 L5 52 Z" fill="#0b0503" />

                <g clip-path="url(#nixie-bulb-clip)">
                  {/* Neon-orange gas discharge plasma + violet mercury base halo */}
                  <rect x="4" y="5" width="30" height="48" fill="url(#nixie-plasma)" />
                  <rect x="4" y="5" width="30" height="48" fill="url(#nixie-mercury)" />

                  {/* Internal ceramic top & bottom insulator wafers */}
                  <rect
                    x="8.5"
                    y="12.5"
                    width="21"
                    height="2.4"
                    rx="1"
                    fill="#3a2f29"
                    stroke="#635347"
                    stroke-width="0.4"
                  />
                  <rect
                    x="8.5"
                    y="47.5"
                    width="21"
                    height="2.8"
                    rx="1"
                    fill="#3a2f29"
                    stroke="#635347"
                    stroke-width="0.4"
                  />

                  {/* Left & right vertical steel cathode support rods */}
                  <line x1="10.2" y1="13" x2="10.2" y2="52" stroke="#47382e" stroke-width="1.1" />
                  <line x1="27.8" y1="13" x2="27.8" y2="52" stroke="#47382e" stroke-width="1.1" />

                  {/* Ghosted unlit stacked cathode wire digits behind active digit */}
                  <text x="19.5" y="39.5" text-anchor="middle" class="nixie-svg-ghost">
                    0
                  </text>
                  <text
                    x="18.6"
                    y="38.8"
                    text-anchor="middle"
                    class="nixie-svg-ghost nixie-svg-ghost--front"
                  >
                    8
                  </text>

                  {/* Active glowing neon-orange cathode wire filament */}
                  <text
                    x="19"
                    y="39"
                    text-anchor="middle"
                    filter="url(#nixie-glow)"
                    class="nixie-svg-digit"
                  >
                    {digit}
                  </text>

                  {/* Hexagonal anode wire mesh cage across front of digit stack */}
                  <rect x="7" y="14.5" width="24" height="33.5" fill="url(#nixie-hex-mesh)" />

                  {/* 3D cylindrical glass shading & curved specular highlight streak */}
                  <rect x="4" y="5" width="30" height="48" fill="url(#nixie-glass-body)" />
                  <path
                    d="M8.5 16 C8.5 10.5 11.5 8.2 14.5 7.5"
                    stroke="rgba(255,255,255,0.55)"
                    stroke-width="1.2"
                    stroke-linecap="round"
                  />
                  <line
                    x1="8.2"
                    y1="17"
                    x2="8.2"
                    y2="49"
                    stroke="rgba(255,255,255,0.28)"
                    stroke-width="1.3"
                    stroke-linecap="round"
                  />
                </g>

                {/* Glass cylinder rim outline */}
                <path
                  d="M5 18 C5 8 11 5 19 5 C27 5 33 8 33 18 L33 52 L5 52 Z"
                  fill="none"
                  stroke="rgba(255,212,172,0.52)"
                  stroke-width="0.95"
                />

                {/* Bakelite / machined metallic collar base */}
                <rect
                  x="3.5"
                  y="51.5"
                  width="31"
                  height="6"
                  rx="1"
                  fill="url(#nixie-socket-grad)"
                  stroke="#080504"
                  stroke-width="0.8"
                />
                <line
                  x1="5"
                  y1="53"
                  x2="33"
                  y2="53"
                  stroke="rgba(255,210,160,0.35)"
                  stroke-width="0.6"
                />

                {/* Brass contact pins seated into socket */}
                <rect x="8" y="57.5" width="2.2" height="4.8" fill="url(#nixie-brass)" />
                <rect x="13.2" y="57.5" width="2.2" height="5.4" fill="url(#nixie-brass)" />
                <rect x="18" y="57.5" width="2.2" height="5.4" fill="url(#nixie-brass)" />
                <rect x="22.8" y="57.5" width="2.2" height="5.4" fill="url(#nixie-brass)" />
                <rect x="27.8" y="57.5" width="2.2" height="4.8" fill="url(#nixie-brass)" />
              </svg>
            </span>
          )}
        </For>
      </div>
    </div>
  );
}
