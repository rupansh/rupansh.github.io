import { createSignal, onCleanup, onMount } from "solid-js";
import { render } from "solid-js/web";
import { HudShell } from "../components/HudShell.tsx";
import "../styles/main.scss";
import "../styles/splash.scss";

function dismissRetroLoader(): void {
  const loader = document.getElementById("retro-loader");
  if (!loader) return;
  loader.setAttribute("data-ready", "true");
  window.setTimeout(() => loader.remove(), 320);
}

function SplashApp() {
  let canvasRef: HTMLCanvasElement | undefined;
  const [backendLabel, setBackendLabel] = createSignal("INITIALIZING UNIT-01 3D ENGINE...");

  onMount(() => {
    dismissRetroLoader();

    let disposeStage: (() => void) | undefined;
    let cancelled = false;

    if (canvasRef) {
      void import("../scenes/unit01-stage.ts")
        .then((mod) => mod.mountUnit01Stage(canvasRef!))
        .then((handle) => {
          if (cancelled) {
            handle.dispose();
            return;
          }
          disposeStage = handle.dispose;
          setBackendLabel(`RENDERER ONLINE // ${handle.backend.toUpperCase()} // UNIT-01 STAGE`);
        })
        .catch(() => {
          setBackendLabel("3D STAGE STANDBY // SOFTWARE FALLBACK");
        });
    }

    onCleanup(() => {
      cancelled = true;
      disposeStage?.();
    });
  });

  return (
    <HudShell activePage="splash" fullBleed>
      <section class="splash-hero">
        <canvas ref={canvasRef} class="splash-canvas" aria-label="Interactive Unit-01 3D scene" />

        <div class="splash-overlay">
          <span class="splash-tag">PILOT ENTRY // EVANGELION TERMINAL</span>
          <h1 class="display-title splash-headline">
            I am Rupansh.
            <br />I code <em>*stuff*</em>
          </h1>
          <p class="splash-sub">
            Systems, kernels, WebGPU, distributed backends, blockchains, AI, and retro-futuristic
            experiments. Drag the viewport to inspect the Unit-01 prototype.
          </p>
          <div class="splash-actions">
            <a href="/skills/">Inspect Skill Matrix</a>
            <a href="/projects/">Open Project Dossiers</a>
            <a href="/blog/">Read Hashnode Logs</a>
          </div>
          <div class="splash-backend-pill">{backendLabel()}</div>
        </div>
      </section>
    </HudShell>
  );
}

const root = document.getElementById("app");
if (root) {
  render(() => <SplashApp />, root);
}
