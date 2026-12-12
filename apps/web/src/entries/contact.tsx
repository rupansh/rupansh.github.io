import { For } from "solid-js";
import { render } from "solid-js/web";
import { HudShell } from "../components/HudShell.tsx";
import "../styles/main.scss";
import "../styles/pages.scss";

const SOCIALS = [
  { label: "GitHub", handle: "github.com/rupansh", href: "https://github.com/rupansh" },
  { label: "Hashnode", handle: "rupansh.hashnode.dev", href: "https://rupansh.hashnode.dev/" },
  { label: "Email", handle: "rupanshsekar@hotmail.com", href: "mailto:rupanshsekar@hotmail.com" },
];

function ContactApp() {
  return (
    <HudShell activePage="contact">
      <header class="page-header">
        <h1 class="display-title">05 // Comms & Social Channels</h1>
        <p>Direct uplink channels. Additional social handles can be wired in anytime.</p>
      </header>

      <section class="contact-links">
        <For each={SOCIALS}>
          {(item) => (
            <a href={item.href} target="_blank" rel="noreferrer">
              <strong>{item.label}</strong>
              <span>{item.handle}</span>
            </a>
          )}
        </For>
      </section>
    </HudShell>
  );
}

const root = document.getElementById("app");
if (root) {
  render(() => <ContactApp />, root);
}
