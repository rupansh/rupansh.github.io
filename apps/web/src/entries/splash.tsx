import { createSignal, onCleanup, onMount } from "solid-js";
import { render } from "solid-js/web";
import { HudShell } from "../components/HudShell.tsx";
import type {
  Unit01ModelSource,
  Unit01StageHandle,
  Unit01Telemetry,
} from "../scenes/unit01-stage.ts";
import "../styles/main.scss";
import "../styles/splash.scss";

const STUFF_WORDS = ["stuff", "kernels", "webgpu", "systems", "chains", "compilers", "mecha"];

function dismissRetroLoader(): void {
  const loader = document.getElementById("retro-loader");
  if (!loader) return;
  loader.setAttribute("data-ready", "true");
  window.setTimeout(() => loader.remove(), 300);
}

function SplashApp() {
  let canvasRef: HTMLCanvasElement | undefined;
  let stageHandle: Unit01StageHandle | undefined;

  const [wordIndex, setWordIndex] = createSignal(0);
  const [glitching, setGlitching] = createSignal(false);
  const [engineReady, setEngineReady] = createSignal(false);
  const [backend, setBackend] = createSignal<string>("INIT");
  const [modelSource, setModelSource] = createSignal<Unit01ModelSource>("proxy");
  const [telemetry, setTelemetry] = createSignal<Unit01Telemetry>({
    state: "ROARING",
    syncRatio: 400.0,
    yawDeg: 0,
    pitchDeg: 0,
  });

  const cycleWord = () => {
    setGlitching(true);
    setWordIndex((idx) => (idx + 1) % STUFF_WORDS.length);
    window.setTimeout(() => setGlitching(false), 180);
  };

  onMount(() => {
    dismissRetroLoader();

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (e.key === "r" || e.key === "R") &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        stageHandle?.resetCamera();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const onDoubleClick = () => {
      stageHandle?.resetCamera();
    };
    canvasRef?.addEventListener("dblclick", onDoubleClick);

    let cancelled = false;
    if (canvasRef) {
      void import("../scenes/unit01-stage.ts")
        .then((mod) =>
          mod.mountUnit01Stage(canvasRef!, {
            onTelemetry: (next) => {
              if (!cancelled) setTelemetry(next);
            },
          }),
        )
        .then((handle) => {
          if (cancelled) {
            handle.dispose();
            return;
          }
          stageHandle = handle;
          setBackend(handle.backend.toUpperCase());
          setModelSource(handle.modelSource);
          setEngineReady(true);
        })
        .catch(() => {
          if (!cancelled) {
            setBackend("OFFLINE");
            setTelemetry({ state: "STANDBY", syncRatio: 0, yawDeg: 0, pitchDeg: 0 });
          }
        });
    }

    onCleanup(() => {
      cancelled = true;
      window.removeEventListener("keydown", onKeyDown);
      canvasRef?.removeEventListener("dblclick", onDoubleClick);
      stageHandle?.dispose();
    });
  });

  const isRoaring = () => telemetry().state === "ROARING";
  const syncBarWidth = () => `${Math.min(100, Math.max(6, (telemetry().syncRatio / 400) * 100))}%`;

  return (
    <HudShell activePage="splash" fullBleed>
      <section class="splash-stage" data-roaring={isRoaring() ? "true" : "false"}>
        <canvas
          ref={canvasRef}
          class="splash-canvas"
          aria-label="Interactive wireframe Unit-01 3D viewport"
        />

        {/* 1990s CAD Millimeter Edge Rulers & CRT Crosshair */}
        <div class="splash-ruler-top" aria-hidden="true" />
        <div class="splash-ruler-left" aria-hidden="true" />
        <div class="splash-crosshair" aria-hidden="true" />

        {/* Top Dense NERV Hazard & Telemetry Rail */}
        <div class="splash-rail" role="status" aria-live="polite">
          <div class="splash-rail__hazard" aria-hidden="true" />
          <div class="splash-rail__bar">
            <span class="splash-rail__stamp">
              {isRoaring() ? "警告 // BERSERK" : "初号機 // EVA-01"}
            </span>
            <span class="splash-rail__cell">
              POWER: <b>INTERNAL</b>
            </span>
            <span class="splash-rail__cell">
              PATTERN: <b>{isRoaring() ? "RED-OVERDRIVE" : "BLUE-NOMINAL"}</b>
            </span>
            <span class="splash-rail__cell splash-rail__cell--wide">
              BUS: 0x01FA·4C00 // MAGI-SYS VER 95.10
            </span>
            <span class="splash-rail__jp" aria-hidden="true">
              立入禁止
            </span>
          </div>
        </div>

        {/* Bottom-Left 1995 Evangelion Title Block + Recessed Hardware Switch Bank */}
        <div class="splash-title-deck">
          <div class="splash-spec-strip">
            <span>FILE: 00-A // TERMINAL-01</span>
            <span>SUBJECT: RUPANSH SEKAR</span>
            <span>STATUS: ACTIVE</span>
          </div>

          <h1 class="display-title splash-headline">
            <span class="splash-headline__line">I AM RUPANSH.</span>
            <span class="splash-headline__line splash-headline__line--sub">
              <span>I CODE</span>
              <button
                type="button"
                class="splash-stuff-btn"
                classList={{ "splash-stuff-btn--glitch": glitching() }}
                onClick={cycleWord}
                title="Cycle focus"
              >
                {STUFF_WORDS[wordIndex()]}
              </button>
            </span>
          </h1>

          <div class="splash-subbar">
            <span class="splash-subbar__tag">LOG</span>
            <span class="splash-subbar__text">
              KERNELS · WEBGPU · SYSTEMS · BLOCKCHAINS · AI · RETRO HARDWARE UI
            </span>
          </div>

          <div class="splash-switch-bay">
            <div class="splash-switch-bay__label">SECTOR SELECT // 移動先選択</div>
            <nav class="splash-sector-links" aria-label="Direct sectors">
              <a href="/skills/">
                <em>01</em>SKILLS
              </a>
              <a href="/projects/">
                <em>02</em>PROJECTS
              </a>
              <a href="/blog/">
                <em>03</em>BLOG
              </a>
              <a href="/contact/">
                <em>04</em>CONTACT
              </a>
            </nav>
          </div>
        </div>

        {/* Right-Side Dense 1995 MAGI Honeycomb & CRT Telemetry Rack */}
        <aside class="splash-telemetry" aria-label="MAGI Telemetry">
          <div class="crt-module">
            <div class="crt-module__bar">
              <span>MAGI SYSTEM // 合議</span>
              <span class="crt-led">{engineReady() ? "ACCEPT" : "BOOT"}</span>
            </div>
            <div class="magi-hex-cluster">
              <div class="magi-hex magi-hex--top">
                <small>01</small>
                <b>MELCHIOR</b>
              </div>
              <div class="magi-hex-row">
                <div class="magi-hex">
                  <small>02</small>
                  <b>BALTHASAR</b>
                </div>
                <div class="magi-hex">
                  <small>03</small>
                  <b>CASPER</b>
                </div>
              </div>
            </div>
          </div>

          <div class="crt-module">
            <div class="crt-module__bar">
              <span>同期率 // A10 HARMONICS</span>
              <span class="crt-sync-num">{telemetry().syncRatio.toFixed(1)}%</span>
            </div>
            <div class="led-meter">
              <div class="led-meter__fill" style={{ width: syncBarWidth() }} />
            </div>
            <div class="oscilloscope">
              <svg viewBox="0 0 180 42" preserveAspectRatio="none" aria-hidden="true">
                <path
                  class="oscilloscope__a"
                  d="M0 21 Q 15 3, 30 21 T 60 21 T 90 21 T 120 21 T 150 21 T 180 21"
                />
                <path
                  class="oscilloscope__b"
                  d="M0 21 Q 15 38, 30 21 T 60 21 T 90 21 T 120 21 T 150 21 T 180 21"
                />
              </svg>
            </div>
          </div>

          <div class="crt-module crt-module--table">
            <table class="crt-table">
              <tbody>
                <tr>
                  <th>STATE</th>
                  <td>{telemetry().state}</td>
                </tr>
                <tr>
                  <th>ENGINE</th>
                  <td>{backend()}</td>
                </tr>
                <tr>
                  <th>MESH</th>
                  <td>{modelSource() === "glb" ? "UNIT01.GLB" : "WIRE-PROXY"}</td>
                </tr>
                <tr>
                  <th>OPTIC</th>
                  <td>
                    {telemetry().yawDeg}° / {telemetry().pitchDeg}°
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </aside>

        {/* Subtle Translucent Camera Hint (no dedicated button) */}
        <div class="splash-cam-hint" aria-hidden="true">
          [R] / DBL-CLICK · RECENTER
        </div>
      </section>
    </HudShell>
  );
}

const root = document.getElementById("app");
if (root) {
  render(() => <SplashApp />, root);
}
