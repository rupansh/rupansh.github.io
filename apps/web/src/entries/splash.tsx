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

const STUFF_WORDS = [
  "*stuff*",
  "*kernels*",
  "*webgpu*",
  "*systems*",
  "*chains*",
  "*compilers*",
  "*mecha*",
];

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
  const [backend, setBackend] = createSignal<string>("BOOTING");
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

  const handleRoar = () => {
    stageHandle?.triggerRoar();
  };

  const handleResetCam = () => {
    stageHandle?.resetCamera();
  };

  onMount(() => {
    dismissRetroLoader();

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
      stageHandle?.dispose();
    });
  });

  const isRoaring = () => telemetry().state === "ROARING";
  const syncBarWidth = () => `${Math.min(100, Math.max(4, (telemetry().syncRatio / 400) * 100))}%`;

  return (
    <HudShell activePage="splash" fullBleed>
      <section class="splash-stage" data-roaring={isRoaring() ? "true" : "false"}>
        <canvas
          ref={canvasRef}
          class="splash-canvas"
          aria-label="Interactive wireframe Unit-01 3D mecha. Drag to orbit, click to roar."
        />

        {/* Retro CRT viewfinder corner crosshairs */}
        <div class="splash-reticle splash-reticle--tl" aria-hidden="true" />
        <div class="splash-reticle splash-reticle--tr" aria-hidden="true" />
        <div class="splash-reticle splash-reticle--bl" aria-hidden="true" />
        <div class="splash-reticle splash-reticle--br" aria-hidden="true" />

        {/* Top NERV Emergency / Status Ribbon */}
        <div class="splash-ribbon" role="status" aria-live="polite">
          <span class="splash-ribbon__code">
            {isRoaring() ? "ALERT // BERSERK ROAR" : "NERV-01 // CAGE TERMINAL"}
          </span>
          <span class="splash-ribbon__sep" aria-hidden="true">
            ///
          </span>
          <span class="splash-ribbon__msg">
            {isRoaring()
              ? "UNIT-01 JAW UNLOCKED — SYNC OVERDRIVE"
              : "DRAG VIEWPORT TO ORBIT · CLICK MECHA TO ROAR"}
          </span>
        </div>

        {/* Bottom-Left Asymmetric Evangelion Title Card */}
        <div class="splash-title-deck">
          <div class="splash-ep-tag">
            <span>EPISODE: 01</span>
            <span>PILOT: RUPANSH SEKAR</span>
          </div>

          <h1 class="display-title splash-headline">
            <span class="splash-headline__line">I AM RUPANSH.</span>
            <span class="splash-headline__line">
              I CODE{" "}
              <button
                type="button"
                class="splash-stuff-btn"
                classList={{ "splash-stuff-btn--glitch": glitching() }}
                onClick={cycleWord}
                title="Click to cycle specialty"
              >
                {STUFF_WORDS[wordIndex()]}
              </button>
            </span>
          </h1>

          <p class="splash-manifesto">
            LOW-LEVEL SYSTEMS // KERNELS // WEBGPU // BLOCKCHAINS // AI // RETRO INTERFACES.
          </p>

          <div class="splash-console-row">
            <nav class="splash-sector-links" aria-label="Direct sectors">
              <a href="/skills/">[01] SKILLS</a>
              <a href="/projects/">[02] PROJECTS</a>
              <a href="/blog/">[03] BLOG</a>
              <a href="/contact/">[04] CONTACT</a>
            </nav>

            <div class="splash-overrides">
              <button type="button" class="override-btn override-btn--danger" onClick={handleRoar}>
                [!] TRIGGER ROAR
              </button>
              <button type="button" class="override-btn" onClick={handleResetCam}>
                [R] RESET CAM
              </button>
            </div>
          </div>
        </div>

        {/* Right-Side MAGI Live Telemetry Column */}
        <aside class="splash-telemetry" aria-label="Unit-01 Telemetry">
          <div class="tel-block">
            <div class="tel-block__head">
              <span>MAGI CONSENSUS</span>
              <span class="tel-ok">{engineReady() ? "ACCEPT" : "SYNC"}</span>
            </div>
            <div class="tel-magi-grid">
              <span>MEL-01</span>
              <span>BAL-02</span>
              <span>CAS-03</span>
            </div>
          </div>

          <div class="tel-block">
            <div class="tel-block__head">
              <span>A10 SYNC RATIO</span>
              <span class="tel-sync-val">{telemetry().syncRatio.toFixed(1)}%</span>
            </div>
            <div class="tel-meter">
              <div class="tel-meter__fill" style={{ width: syncBarWidth() }} />
            </div>
            <svg
              class="tel-wave"
              viewBox="0 0 180 34"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                class="tel-wave__primary"
                d="M0 17 Q 15 2, 30 17 T 60 17 T 90 17 T 120 17 T 150 17 T 180 17"
              />
              <path
                class="tel-wave__secondary"
                d="M0 17 Q 15 31, 30 17 T 60 17 T 90 17 T 120 17 T 150 17 T 180 17"
              />
            </svg>
          </div>

          <div class="tel-block tel-readout">
            <div>
              <small>STATE</small>
              <strong>{telemetry().state}</strong>
            </div>
            <div>
              <small>ENGINE</small>
              <strong>{backend()}</strong>
            </div>
            <div>
              <small>MESH</small>
              <strong>{modelSource() === "glb" ? "UNIT01.GLB" : "WIRE-PROXY"}</strong>
            </div>
            <div>
              <small>OPTIC</small>
              <strong>
                {telemetry().yawDeg}°/{telemetry().pitchDeg}°
              </strong>
            </div>
          </div>
        </aside>
      </section>
    </HudShell>
  );
}

const root = document.getElementById("app");
if (root) {
  render(() => <SplashApp />, root);
}
