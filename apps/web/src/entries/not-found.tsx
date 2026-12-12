import { render } from "solid-js/web";
import { HudShell } from "../components/HudShell.tsx";
import "../styles/main.scss";
import "../styles/pages.scss";

function NotFoundApp() {
  return (
    <HudShell activePage="404">
      <header class="page-header">
        <h1 class="display-title">ERROR 404 // PATTERN BLUE NOT FOUND</h1>
        <p>The requested sector does not exist in MAGI memory.</p>
      </header>
      <p>
        <a href="/">← RETURN TO SPLASH TERMINAL</a>
      </p>
    </HudShell>
  );
}

const root = document.getElementById("app");
if (root) {
  render(() => <NotFoundApp />, root);
}
