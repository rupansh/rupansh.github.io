import type { JSX } from "solid-js";
import { For, onCleanup, onMount } from "solid-js";
import { KatanaCursor } from "./KatanaCursor.tsx";
import { RotatingCdPlayer } from "./RotatingCdPlayer.tsx";
import { VacuumTubeCounter } from "./VacuumTubeCounter.tsx";

export type PageId = "splash" | "skills" | "projects" | "blog" | "contact" | "404";

const NAV_ITEMS: Array<{ id: PageId; num: string; label: string; href: string }> = [
  { id: "splash", num: "01", label: "HOME", href: "/" },
  { id: "skills", num: "02", label: "SKILLS", href: "/skills/" },
  { id: "projects", num: "03", label: "PROJECTS", href: "/projects/" },
  { id: "blog", num: "04", label: "BLOG", href: "/blog/" },
  { id: "contact", num: "05", label: "CONTACT", href: "/contact/" },
];

export interface HudShellProps {
  activePage: PageId;
  fullBleed?: boolean;
  children: JSX.Element;
}

export function HudShell(props: HudShellProps) {
  let headerRef!: HTMLElement;

  onMount(() => {
    // Things that pin or scroll to just below the header offset themselves by --hud-h (0 when it is not pinned).
    const sync = () => {
      const pinned = getComputedStyle(headerRef).position === "sticky";
      document.documentElement.style.setProperty(
        "--hud-h",
        pinned ? `${headerRef.offsetHeight}px` : "0px",
      );
    };
    const observer = new ResizeObserver(sync);
    observer.observe(headerRef);
    window.addEventListener("resize", sync);
    onCleanup(() => {
      observer.disconnect();
      window.removeEventListener("resize", sync);
    });
  });

  return (
    <div class="hud-layout">
      <a class="skip-link" href="#main">
        SKIP // MAIN
      </a>
      <header ref={headerRef} class="hud-header">
        <a class="hud-brand" href="/">
          <span>RUPANSH</span>
        </a>

        <nav class="hud-nav" aria-label="Primary">
          <For each={NAV_ITEMS}>
            {(item) => (
              <a href={item.href} aria-current={props.activePage === item.id ? "page" : undefined}>
                <span class="hud-nav__num">{item.num}</span> {item.label}
              </a>
            )}
          </For>
        </nav>

        <div class="hud-telemetry">
          <RotatingCdPlayer />
          <VacuumTubeCounter />
        </div>
      </header>

      <main
        id="main"
        tabindex="-1"
        class="hud-main"
        classList={{ "hud-main--fullbleed": Boolean(props.fullBleed) }}
      >
        {props.children}
      </main>

      <footer class="hud-footer">
        <span>© Rupansh Sekar.</span>
        <span class="hud-footer__meta">
          MAGI-01 CRT TERMINAL // <span lang="ja">内部電源</span> // SYS.OK
          <span class="hud-footer__cursor" aria-hidden="true" />
        </span>
      </footer>

      <KatanaCursor />
    </div>
  );
}
