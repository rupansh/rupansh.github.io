import { render } from "solid-js/web";
import { HudShell } from "../components/HudShell.tsx";
import "../styles/main.scss";
import "../styles/pages.scss";

function ProjectsApp() {
  return (
    <HudShell activePage="projects">
      <header class="page-header">
        <h1 class="display-title">03 // Major Project Dossiers</h1>
        <p>
          Each major project will receive a bespoke interactive presentation layout plus an explicit
          authorship classification badge.
        </p>
      </header>

      <section class="dossier-grid">
        <article class="magi-frame dossier-card">
          <span class="badge-authorship" data-authorship="human">
            HUMAN CODED
          </span>
          <h2>DOSSIER SLOT // 01</h2>
          <p>Reserved for custom per-project visual direction & interactive showcase.</p>
        </article>

        <article class="magi-frame dossier-card">
          <span class="badge-authorship" data-authorship="ai-assisted">
            AI-ASSISTED
          </span>
          <h2>DOSSIER SLOT // 02</h2>
          <p>Ready to design unique presentation formats iteratively.</p>
        </article>

        <article class="magi-frame dossier-card">
          <span class="badge-authorship" data-authorship="vibe">
            VIBE CODED
          </span>
          <h2>DOSSIER SLOT // 03</h2>
          <p>Transparent authorship telemetry built into the shared schema.</p>
        </article>
      </section>
    </HudShell>
  );
}

const root = document.getElementById("app");
if (root) {
  render(() => <ProjectsApp />, root);
}
