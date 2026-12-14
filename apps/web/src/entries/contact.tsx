import { createEffect, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { render } from "solid-js/web";
import { HudShell } from "../components/HudShell.tsx";
import "../styles/main.scss";
import "../styles/contact.scss";

interface ContactChannel {
  id: string;
  code: string;
  label: string;
  handle: string;
  copyValue: string;
  href: string;
  logoPath?: string;
  freqMhz: string;
  carrierHz: number;
  modDepth: number;
  morse: string;
}

const CHANNELS: ContactChannel[] = [
  {
    id: "github",
    code: "CH-01",
    label: "GitHub",
    handle: "github.com/rupansh",
    copyValue: "https://github.com/rupansh",
    href: "https://github.com/rupansh",
    logoPath: "logos/github.svg",
    freqMhz: "142.80",
    carrierHz: 3.2,
    modDepth: 0.42,
    morse: "--. ....",
  },
  {
    id: "x",
    code: "CH-02",
    label: "X",
    handle: "@rupansh_1",
    copyValue: "https://x.com/rupansh_1",
    href: "https://x.com/rupansh_1",
    logoPath: "logos/x.svg",
    freqMhz: "144.20",
    carrierHz: 4.1,
    modDepth: 0.56,
    morse: "-..-",
  },
  {
    id: "telegram",
    code: "CH-03",
    label: "Telegram",
    handle: "@rupansh1",
    copyValue: "https://t.me/rupansh1",
    href: "https://t.me/rupansh1",
    logoPath: "logos/telegram.svg",
    freqMhz: "146.52",
    carrierHz: 2.7,
    modDepth: 0.38,
    morse: "- --.",
  },
  {
    id: "facebook",
    code: "CH-04",
    label: "Facebook",
    handle: "facebook.com/gv23bncjm",
    copyValue: "https://www.facebook.com/gv23bncjm/",
    href: "https://www.facebook.com/gv23bncjm/",
    logoPath: "logos/facebook.svg",
    freqMhz: "148.10",
    carrierHz: 3.6,
    modDepth: 0.48,
    morse: "..-. -...",
  },
  {
    id: "hashnode",
    code: "CH-05",
    label: "Hashnode",
    handle: "rupansh.hashnode.dev",
    copyValue: "https://rupansh.hashnode.dev/",
    href: "https://rupansh.hashnode.dev/",
    logoPath: "logos/hashnode.svg",
    freqMhz: "150.40",
    carrierHz: 5.0,
    modDepth: 0.34,
    morse: ".... -.",
  },
  {
    id: "email",
    code: "CH-06",
    label: "Email",
    handle: "rupanshsekar@hotmail.com",
    copyValue: "rupanshsekar@hotmail.com",
    href: "mailto:rupanshsekar@hotmail.com",
    freqMhz: "152.90",
    carrierHz: 2.2,
    modDepth: 0.52,
    morse: ". --",
  },
];

function formatUtcClock(d: Date): string {
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  const ss = String(d.getUTCSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss} UTC`;
}

function ContactApp() {
  const baseUrl = import.meta.env.BASE_URL;
  const [activeId, setActiveId] = createSignal<string>(CHANNELS[0]!.id);
  const [copiedId, setCopiedId] = createSignal<string | null>(null);
  // Read out by screen readers; the decorative bus log is not.
  const [copyStatus, setCopyStatus] = createSignal("");
  const [utcClock, setUtcClock] = createSignal<string>(formatUtcClock(new Date()));
  const [pingLog, setPingLog] = createSignal<string[]>([
    "SYS // COMMS ARRAY ONLINE",
    "TUNER // LOCKED CH-01 142.80 MHZ",
  ]);

  let scopeCanvas: HTMLCanvasElement | undefined;
  let pingPulse = 0;

  const activeChannel = () => CHANNELS.find((c) => c.id === activeId()) ?? CHANNELS[0]!;

  const pushLog = (line: string) => {
    setPingLog((prev) => [line, ...prev].slice(0, 4));
  };

  const tuneChannel = (ch: ContactChannel) => {
    if (activeId() !== ch.id) {
      setActiveId(ch.id);
      pingPulse = Math.max(pingPulse, 0.55);
      pushLog(`TUNE // ${ch.code} ${ch.label.toUpperCase()} · ${ch.freqMhz} MHZ`);
    }
  };

  const triggerPing = () => {
    const ch = activeChannel();
    pingPulse = 1;
    const ms = Math.round(14 + Math.random() * 19);
    pushLog(`PING -> ${ch.code} (${ch.label.toUpperCase()}) // ACK ${ms}MS`);
  };

  const copyHandle = async (ch: ContactChannel) => {
    try {
      await navigator.clipboard.writeText(ch.copyValue);
      setCopiedId(ch.id);
      pingPulse = 0.85;
      pushLog(`COPY // ${ch.code} CLIPBOARD OK`);
      setCopyStatus(`COPY // ${ch.label} CLIPBOARD OK`);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === ch.id ? null : cur));
      }, 1500);
    } catch {
      pushLog(`COPY // ${ch.code} DENIED`);
      setCopyStatus(`COPY // ${ch.label} DENIED`);
    }
  };

  onMount(() => {
    const clockTimer = window.setInterval(() => {
      setUtcClock(formatUtcClock(new Date()));
    }, 1000);

    // Reduced motion: one still trace per tuned channel instead of a running sweep.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let curFreq = CHANNELS[0]!.carrierHz;
    let curMod = CHANNELS[0]!.modDepth;
    let lastTime = performance.now();

    const drawScope = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      pingPulse = still ? 0 : Math.max(0, pingPulse - dt * 1.45);

      const ch = activeChannel();
      const ease = still ? 1 : Math.min(1, dt * 7);
      curFreq += (ch.carrierHz - curFreq) * ease;
      curMod += (ch.modDepth - curMod) * ease;

      const canvas = scopeCanvas;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(1, Math.floor(rect.width));
        const h = Math.max(1, Math.floor(rect.height));
        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }

        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);

          const sec = now / 1000;
          const cy = h * 0.46;

          // Graticule grid
          ctx.strokeStyle = "rgba(255, 106, 0, 0.14)";
          ctx.lineWidth = 1;
          for (let gx = 32; gx < w; gx += 32) {
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, h);
            ctx.stroke();
          }
          for (let gy = 28; gy < h; gy += 28) {
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.lineTo(w, gy);
            ctx.stroke();
          }

          // Bottom FFT spectrum analyzer bars keyed to tuned channel
          const barCount = 36;
          const barW = w / barCount;
          for (let i = 0; i < barCount; i++) {
            const u = i / (barCount - 1);
            const centerDist = Math.abs(u - (curFreq - 1.8) / 3.8);
            const peak = Math.exp(-centerDist * centerDist * 28);
            const jitter = 0.25 + 0.75 * Math.abs(Math.sin(sec * (5 + (i % 5)) + i * 1.3));
            const bh = (8 + peak * (h * 0.34) + pingPulse * 14) * jitter;
            ctx.fillStyle = peak > 0.45 ? "rgba(57, 255, 20, 0.38)" : "rgba(255, 106, 0, 0.22)";
            ctx.fillRect(i * barW + 2, h - bh, Math.max(2, barW - 4), bh);
          }

          // Carrier-modulated envelope wave (amber)
          ctx.strokeStyle = "rgba(255, 106, 0, 0.55)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          for (let x = 0; x <= w; x += 4) {
            const u = x / w;
            const env = Math.sin(u * Math.PI * 2 * curMod * 4 - sec * 2.2);
            const y = cy + env * (h * 0.24);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();

          // Live high-frequency RF carrier signal (phosphor green)
          ctx.strokeStyle = pingPulse > 0.25 ? "#ffbe2e" : "#39ff14";
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          for (let x = 0; x <= w; x += 2) {
            const u = x / w;
            const env = 0.45 + 0.55 * Math.sin(u * Math.PI * 2 * curMod * 3 - sec * 1.9);
            const carrier = Math.sin(u * Math.PI * 2 * curFreq * 4.2 + sec * 8.5);
            const boost = 1 + pingPulse * 0.35;
            const y = cy + carrier * env * (h * 0.28) * boost;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();

          // Ping sweep beam when [PING] is pressed or channel retuned
          if (pingPulse > 0.02) {
            const sweepX = (1 - pingPulse) * w;
            ctx.strokeStyle = `rgba(255, 190, 46, ${(pingPulse * 0.9).toFixed(3)})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(sweepX, 0);
            ctx.lineTo(sweepX, h);
            ctx.stroke();
          }
        }
      }

      if (!still) rafId = window.requestAnimationFrame(drawScope);
    };

    if (still) {
      createEffect(() => {
        activeId();
        drawScope(performance.now());
      });
      // No loop is running to repaint the trace at its new size
      const redraw = new ResizeObserver(() => drawScope(performance.now()));
      if (scopeCanvas) redraw.observe(scopeCanvas);
      onCleanup(() => redraw.disconnect());
    } else {
      rafId = window.requestAnimationFrame(drawScope);
    }

    onCleanup(() => {
      window.clearInterval(clockTimer);
      window.cancelAnimationFrame(rafId);
    });
  });

  return (
    <HudShell activePage="contact" fullBleed>
      <div class="contact-console">
        <div class="contact-ruler-top" aria-hidden="true" />
        <div class="contact-ruler-left" aria-hidden="true" />

        {/* Top Dense NERV Hazard & Comms Telemetry Rail */}
        <header class="contact-rail">
          <div class="contact-rail__hazard" aria-hidden="true" />
          <div class="contact-rail__bar">
            <h1 class="contact-rail__stamp">
              <span lang="ja">通信網</span> // CONTACT
            </h1>
            <span class="contact-rail__cell">
              CHANNELS: <b>0{CHANNELS.length}</b>
            </span>
            <span class="contact-rail__cell">
              LOCKED: <b>{activeChannel().code}</b>
            </span>
            <span class="contact-rail__cell">
              CARRIER: <b>{activeChannel().freqMhz} MHZ</b>
            </span>
            <span class="contact-rail__cell contact-rail__cell--wide">
              TIME: <b>{utcClock()}</b>
            </span>
            <span class="contact-rail__jp" aria-hidden="true">
              通信待機
            </span>
          </div>
        </header>

        {/* Upper Interactive RF Signal Transceiver + Live Bus Log */}
        <section class="contact-transceiver" aria-label="Comms signal transceiver">
          <div class="contact-rack contact-scope">
            <div class="contact-rack__bar">
              <span class="contact-rack__title">
                <span class="contact-rack__led" />
                RF TRANSCEIVER // 搬送波解析
              </span>
              <div class="contact-scope__actions">
                <span class="contact-scope__freq">
                  {activeChannel().code} · {activeChannel().freqMhz} MHZ
                </span>
                <button type="button" class="contact-btn contact-btn--xs" onClick={triggerPing}>
                  PING SIGNAL
                </button>
              </div>
            </div>

            <div class="contact-scope__screen">
              <canvas ref={scopeCanvas} class="contact-scope__canvas" />
              <div class="contact-scope__hud-tl" aria-hidden="true">
                TARGET: {activeChannel().label.toUpperCase()}
              </div>
              <div class="contact-scope__hud-br" aria-hidden="true">
                CW: {activeChannel().morse}
              </div>
            </div>
          </div>

          <aside class="contact-rack contact-bus">
            <div class="contact-rack__bar">
              <span class="contact-rack__title">UPLINK TELEMETRY // 接続状態</span>
              <span class="contact-rack__badge">{activeChannel().code}</span>
            </div>

            <div class="contact-bus__body">
              <table class="contact-spec-table">
                <tbody>
                  <tr>
                    <th>CHANNEL</th>
                    <td>{activeChannel().label.toUpperCase()}</td>
                  </tr>
                  <tr>
                    <th>HANDLE</th>
                    <td>{activeChannel().handle}</td>
                  </tr>
                  <tr>
                    <th>FREQ</th>
                    <td>{activeChannel().freqMhz} MHZ</td>
                  </tr>
                  <tr>
                    <th>CW ID</th>
                    <td>{activeChannel().morse}</td>
                  </tr>
                </tbody>
              </table>

              <div class="contact-log" role="log" aria-live="off">
                <For each={pingLog()}>{(line) => <div class="contact-log__line">{line}</div>}</For>
              </div>
              <span class="sr-only" role="status">
                {copyStatus()}
              </span>
            </div>
          </aside>
        </section>

        {/* 6-Channel Switchboard Patch Bay with Static Unmodified Brand Logos */}
        <section class="contact-rack contact-bay" aria-label="Direct contact channels">
          <div class="contact-rack__bar">
            <span class="contact-rack__title">
              <span class="contact-rack__led" />
              PATCH BAY // 外部通信端子
            </span>
            <span class="contact-rack__count">0{CHANNELS.length} ACTIVE</span>
          </div>

          <div class="contact-grid">
            <For each={CHANNELS}>
              {(ch) => {
                const isLocked = () => activeId() === ch.id;
                const isCopied = () => copiedId() === ch.id;

                return (
                  <article
                    class="channel-card"
                    classList={{ "channel-card--active": isLocked() }}
                    onMouseEnter={() => tuneChannel(ch)}
                    onFocusIn={() => tuneChannel(ch)}
                  >
                    <div class="channel-card__top">
                      <span class="channel-card__code">{ch.code}</span>
                      <span class="channel-card__freq">{ch.freqMhz} MHZ</span>
                      <span class="channel-card__led" data-on={isLocked()} />
                    </div>

                    <div class="channel-card__main">
                      {/* Static, unmodified brand mark — zero animation or distortion */}
                      <div class="channel-card__logo">
                        <Show
                          when={ch.logoPath}
                          fallback={
                            <svg
                              width="28"
                              height="28"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="#ffbe2e"
                              stroke-width="1.8"
                              aria-hidden="true"
                            >
                              <rect x="2" y="4" width="20" height="16" />
                              <path d="M2 6 L12 13 L22 6" />
                            </svg>
                          }
                        >
                          {(logo) => (
                            <img
                              src={`${baseUrl}${logo()}`}
                              alt={ch.label}
                              width={28}
                              height={28}
                              draggable={false}
                            />
                          )}
                        </Show>
                      </div>

                      <div class="channel-card__info">
                        <h2 class="channel-card__name">{ch.label}</h2>
                        <span class="channel-card__handle">{ch.handle}</span>
                      </div>
                    </div>

                    <div class="channel-card__actions">
                      <a
                        class="contact-btn contact-btn--primary"
                        href={ch.href}
                        target={ch.href.startsWith("mailto:") ? undefined : "_blank"}
                        rel={ch.href.startsWith("mailto:") ? undefined : "noopener noreferrer"}
                        aria-label={`Open ${ch.label}`}
                      >
                        OPEN ↗
                      </a>
                      <button
                        type="button"
                        class="contact-btn"
                        data-copied={isCopied()}
                        aria-label={`Copy ${ch.label}`}
                        onClick={() => void copyHandle(ch)}
                      >
                        {isCopied() ? "COPIED" : "COPY"}
                      </button>
                    </div>
                  </article>
                );
              }}
            </For>
          </div>
        </section>
      </div>
    </HudShell>
  );
}

const root = document.getElementById("app");
if (root) {
  const dispose = render(() => <ContactApp />, root);
  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      dispose();
      root.innerHTML = "";
    });
  }
}
