import type { JSX } from "solid-js";
import { For } from "solid-js";
import { KatanaCursor } from "./KatanaCursor.tsx";
import { RotatingCdPlayer } from "./RotatingCdPlayer.tsx";
import { VacuumTubeCounter } from "./VacuumTubeCounter.tsx";

export type PageId = "splash" | "skills" | "projects" | "blog" | "contact" | "404";

const NAV_ITEMS: Array<{ id: PageId; label: string; href: string }> = [
  { id: "splash", label: "01.SPLASH", href: "/" },
  { id: "skills", label: "02.SKILLS", href: "/skills/" },
  { id: "projects", label: "03.PROJECTS", href: "/projects/" },
  { id: "blog", label: "04.BLOG", href: "/blog/" },
  { id: "contact", label: "05.CONTACT", href: "/contact/" },
];

export interface HudShellProps {
  activePage: PageId;
  fullBleed?: boolean;
  children: JSX.Element;
}

export function HudShell(props: HudShellProps) {
  return (
    <div class="hud-layout">
      <header class="hud-header">
        <a class="hud-brand" href="/">
          <span>RUPANSH // MAGI-01</span>
          <small>特務機関</small>
        </a>

        <nav class="hud-nav" aria-label="Primary">
          <For each={NAV_ITEMS}>
            {(item) => (
              <a href={item.href} aria-current={props.activePage === item.id ? "page" : undefined}>
                {item.label}
              </a>
            )}
          </For>
        </nav>

        <div class="hud-telemetry">
          <RotatingCdPlayer />
          <VacuumTubeCounter />
        </div>
      </header>

      <main class="hud-main" classList={{ "hud-main--fullbleed": Boolean(props.fullBleed) }}>
        {props.children}
      </main>

      <footer class="hud-footer">
        <span>© Rupansh Sekar.</span>
        <span class="hud-footer__meta">
          MAGI-01 CRT TERMINAL // 内部電源 // SYS.OK
          <span class="hud-footer__cursor" aria-hidden="true" />
        </span>
      </footer>

      <KatanaCursor />
    </div>
  );
}
