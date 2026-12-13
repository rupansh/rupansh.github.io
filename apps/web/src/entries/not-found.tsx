import { render } from "solid-js/web";
import { HudShell } from "../components/HudShell.tsx";
import "../styles/main.scss";
import "../styles/pages.scss";

function NotFoundApp() {
  return (
    <HudShell activePage="404" fullBleed>
      <section class="lost-console">
        <div class="lost-plate">
          <div class="lost-plate__hazard" aria-hidden="true" />
          <p class="lost-plate__code" aria-hidden="true">
            404
          </p>
          <h1 class="display-title lost-plate__title">ERROR 404 // PATTERN BLUE NOT FOUND</h1>
          <p class="lost-plate__text">The requested sector does not exist in MAGI memory.</p>
          <a class="lost-plate__key" href="/">
            ← RETURN TO SPLASH TERMINAL
          </a>
          <div class="lost-plate__hazard" aria-hidden="true" />
        </div>
      </section>
    </HudShell>
  );
}

const root = document.getElementById("app");
if (root) {
  render(() => <NotFoundApp />, root);
}
