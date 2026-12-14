import { createSignal, For, onCleanup, onMount } from "solid-js";
import { getCachedVisitorSnapshot, subscribeVisitors } from "../lib/worker-client.ts";

const DIGIT_SLOTS = 6;

function formatDigits(count: number | null): string[] {
  if (count === null) {
    return Array.from({ length: DIGIT_SLOTS }, () => "-");
  }
  // Past six digits the tubes peg at 999999 instead of dropping the leading digit.
  return String(Math.min(10 ** DIGIT_SLOTS - 1, Math.max(0, Math.floor(count))))
    .padStart(DIGIT_SLOTS, "0")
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
      role="img"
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

          <filter id="nixie-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="0.9" result="blur1" />
            <feGaussianBlur stdDeviation="2.0" result="blur2" />
            <feMerge>
              <feMergeNode in="blur2" />
              <feMergeNode in="blur1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <clipPath id="nixie-bulb-clip">
            <path d="M5 15.5 C5 7 11 4.2 19 4.2 C27 4.2 33 7 33 15.5 L33 46 L5 46 Z" />
          </clipPath>
        </defs>
      </svg>

      <span class="vacuum-counter__plate">
        <span class="vacuum-counter__label">VISITORS</span>
        <span class="vacuum-counter__sub">IN-14</span>
      </span>

      <div class="vacuum-counter__tubes" aria-hidden="true">
        <For each={formatDigits(total())}>
          {(digit, idx) => (
            <span class="nixie-tube" style={{ "--tube-i": idx() }}>
              <svg class="nixie-tube__svg" viewBox="0 0 38 56" fill="none">
                {/* Glass exhaust evacuation tip at crown */}
                <path
                  d="M16.5 5 C16.5 2 17.8 0.8 19 0.8 C20.2 0.8 21.5 2 21.5 5"
                  fill="rgba(255,235,215,0.22)"
                  stroke="rgba(255,220,185,0.58)"
                  stroke-width="0.9"
                />

                {/* Dark vacuum chamber interior */}
                <path
                  d="M5 15.5 C5 7 11 4.2 19 4.2 C27 4.2 33 7 33 15.5 L33 46 L5 46 Z"
                  fill="#0b0503"
                />

                <g clip-path="url(#nixie-bulb-clip)">
                  {/* Neon-orange gas discharge plasma + violet mercury base halo */}
                  <rect x="4" y="4" width="30" height="43" fill="url(#nixie-plasma)" />
                  <rect x="4" y="4" width="30" height="43" fill="url(#nixie-mercury)" />

                  {/* Internal ceramic top & bottom insulator wafers */}
                  <rect
                    x="8.5"
                    y="10.2"
                    width="21"
                    height="2.1"
                    rx="0.8"
                    fill="#3a2f29"
                    stroke="#635347"
                    stroke-width="0.4"
                  />
                  <rect
                    x="8.5"
                    y="42"
                    width="21"
                    height="2.3"
                    rx="0.8"
                    fill="#3a2f29"
                    stroke="#635347"
                    stroke-width="0.4"
                  />

                  {/* Left & right vertical steel cathode support rods */}
                  <line x1="10.2" y1="11" x2="10.2" y2="46" stroke="#47382e" stroke-width="1.1" />
                  <line x1="27.8" y1="11" x2="27.8" y2="46" stroke="#47382e" stroke-width="1.1" />

                  {/* Ghosted unlit stacked cathode wire digits behind active digit */}
                  <text x="19.5" y="35.8" text-anchor="middle" class="nixie-svg-ghost">
                    0
                  </text>
                  <text
                    x="18.6"
                    y="35.1"
                    text-anchor="middle"
                    class="nixie-svg-ghost nixie-svg-ghost--front"
                  >
                    8
                  </text>

                  {/* Hexagonal anode wire mesh cage */}
                  <rect x="7" y="12.5" width="24" height="30" fill="url(#nixie-hex-mesh)" />

                  {/* Active glowing neon-orange cathode wire filament */}
                  <text
                    x="19"
                    y="35.5"
                    text-anchor="middle"
                    filter="url(#nixie-glow)"
                    class="nixie-svg-digit"
                  >
                    {digit}
                  </text>

                  {/* 3D cylindrical glass shading & curved specular highlight streak */}
                  <rect x="4" y="4" width="30" height="43" fill="url(#nixie-glass-body)" />
                  <path
                    d="M8.5 14 C8.5 9.2 11.5 7.2 14.5 6.6"
                    stroke="rgba(255,255,255,0.55)"
                    stroke-width="1.2"
                    stroke-linecap="round"
                  />
                  <line
                    x1="8.2"
                    y1="15"
                    x2="8.2"
                    y2="43.5"
                    stroke="rgba(255,255,255,0.28)"
                    stroke-width="1.3"
                    stroke-linecap="round"
                  />
                </g>

                {/* Glass cylinder rim outline */}
                <path
                  d="M5 15.5 C5 7 11 4.2 19 4.2 C27 4.2 33 7 33 15.5 L33 46 L5 46 Z"
                  fill="none"
                  stroke="rgba(255,212,172,0.52)"
                  stroke-width="0.95"
                />

                {/* Bakelite / machined metallic collar base */}
                <rect
                  x="3.5"
                  y="45.5"
                  width="31"
                  height="5"
                  rx="1"
                  fill="url(#nixie-socket-grad)"
                  stroke="#080504"
                  stroke-width="0.8"
                />
                <line
                  x1="5"
                  y1="47"
                  x2="33"
                  y2="47"
                  stroke="rgba(255,210,160,0.35)"
                  stroke-width="0.6"
                />

                {/* Brass contact pins seated into socket */}
                <rect x="8" y="50.5" width="2.2" height="4.2" fill="url(#nixie-brass)" />
                <rect x="13.2" y="50.5" width="2.2" height="4.6" fill="url(#nixie-brass)" />
                <rect x="18" y="50.5" width="2.2" height="4.6" fill="url(#nixie-brass)" />
                <rect x="22.8" y="50.5" width="2.2" height="4.6" fill="url(#nixie-brass)" />
                <rect x="27.8" y="50.5" width="2.2" height="4.2" fill="url(#nixie-brass)" />
              </svg>
            </span>
          )}
        </For>
      </div>
    </div>
  );
}
