import type { AuthorshipClass } from "@portfolio/shared";
import { createEffect, createSignal, For, onCleanup, onMount } from "solid-js";
import { render } from "solid-js/web";
import { HudShell } from "../components/HudShell.tsx";
import "../styles/main.scss";
import "../styles/projects.scss";

interface ProjectEntry {
  code: string;
  name: string;
  repoSlug: string;
  repoUrl: string;
  description: string | null;
  authorship: AuthorshipClass;
  stack: string[];
}

const AUTHORSHIP_LABELS: Record<AuthorshipClass, string> = {
  human: "HUMAN",
  "ai-assisted": "AI-ASSISTED",
  vibe: "VIBE",
};

// Verbatim GitHub descriptions (nothing synthesized)
const PROJECTS: ProjectEntry[] = [
  {
    code: "PRJ-01",
    name: "helios",
    repoSlug: "winboat-org/helios",
    repoUrl: "https://github.com/winboat-org/helios",
    description: "virtio-gpu-gl-pci venus kmd for windows",
    authorship: "vibe",
    stack: ["C / C++", "Rust"],
  },
  {
    code: "PRJ-02",
    name: "lightbringer",
    repoSlug: "Overclock-Validator/lightbringer",
    repoUrl: "https://github.com/Overclock-Validator/lightbringer",
    description:
      "lightweight Solana networking sidecar for ingesting, repairing, caching, and serving recent shred data from Turbine and Repair",
    authorship: "ai-assisted",
    stack: ["Rust"],
  },
  {
    code: "PRJ-03",
    name: "NFS-SAF",
    repoSlug: "rupansh/NFS-SAF",
    repoUrl: "https://github.com/rupansh/NFS-SAF",
    description:
      "An Android Storage Access Framework document provider for NFS (Network File System)",
    authorship: "vibe",
    stack: ["Kotlin"],
  },
  {
    code: "PRJ-04",
    name: "anima-trainer-sm120",
    repoSlug: "rupansh/anima-trainer-sm120",
    repoUrl: "https://github.com/rupansh/anima-trainer-sm120",
    description:
      "Probably the fastest LoKr fine tuning script for anima on SM120 (RTX 6000 Pro Blackwell/RTX 5090)",
    authorship: "vibe",
    stack: ["Python"],
  },
  {
    code: "PRJ-05",
    name: "batmon",
    repoSlug: "rupansh/batmon",
    repoUrl: "https://github.com/rupansh/batmon",
    description: "Just another battery monitor for Linux.",
    authorship: "human",
    stack: ["Rust"],
  },
  {
    code: "PRJ-06",
    name: "pszigx",
    repoSlug: "rupansh/pszigx",
    repoUrl: "https://github.com/rupansh/pszigx",
    description: "WIP PS1 emulator in zig",
    authorship: "human",
    stack: ["Zig"],
  },
  {
    code: "PRJ-07",
    name: "kilogramme-tbd",
    repoSlug: "rupansh/kilogramme-tbd",
    repoUrl: "https://github.com/rupansh/kilogramme-tbd",
    description: "High Performance MTProto Telegram Userbot",
    authorship: "human",
    stack: ["Rust"],
  },
  {
    code: "PRJ-08",
    name: "ChimeraKernelProject",
    repoSlug: "ChimeraKernelProject",
    repoUrl: "https://github.com/ChimeraKernelProject",
    description: "Custom Kernel for Xiaomi Redmi 3s",
    authorship: "human",
    stack: ["C / C++"],
  },
];

type AuthorshipFilter = AuthorshipClass | "all";

const FILTERS: AuthorshipFilter[] = ["all", "human", "ai-assisted", "vibe"];

// The works board: every project stands on the page at once, each in the frame language of
// the portfolio_2024 works page (corner brackets, id label, connector, label / value fields,
// framed button). Nothing is stepped through; the board assembles itself when the page opens
const FIELDS: { label: string; value(p: ProjectEntry): string }[] = [
  { label: "AUTH", value: (p) => AUTHORSHIP_LABELS[p.authorship] },
  { label: "REPO", value: (p) => p.repoSlug },
  { label: "STACK", value: (p) => p.stack.join(" · ") },
  { label: "DESC", value: (p) => p.description ?? "N/A" },
];

// Arrival timings (ms), matching the CSS flickers: same per-project stagger (--i), fields and
// buttons starting when their CSS blink does
const STAGGER_MS = 90;
const FIELDS_AT_MS = 500;
const BTN_AT_MS = 700;
const TYPE_MS = 900;
const TYPE_STAGGER_MS = 50;
const SCRAMBLE_TICK_MS = 40;
const GLYPHS = "01<>/[]#=+-_";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const pad2 = (n: number) => String(n).padStart(2, "0");

const countOf = (filter: AuthorshipFilter) =>
  filter === "all" ? PROJECTS.length : PROJECTS.filter((p) => p.authorship === filter).length;

const quartOut = (t: number) => 1 - (1 - t) ** 4;

const glyphs = (n: number) =>
  Array.from({ length: n }, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join("");

// A camel-case repo name is shown as its separate words: ChimeraKernelProject reads
// CHIMERA KERNEL PROJECT in the board's capitals
const spacedName = (name: string) => name.replace(/(?<=[a-z])(?=[A-Z])/g, " ");

// Every name stays on one line of its frame: one too long for the board's title size is set
// smaller, type size only, so its letters keep their shape. Below FIT_MIN of that size it would
// be too small to read as a title, so it holds there and wraps at its break points instead
const FIT_MIN = 0.6;

const fitNames = (els: HTMLElement[]) => {
  for (const el of els) {
    el.style.fontSize = "";
    delete el.dataset.wrap;
  }
  // 0.99: the measured widths are whole pixels
  const fits = els.map((el) => (el.clientWidth / el.scrollWidth) * 0.99);
  els.forEach((el, i) => {
    const fit = fits[i]!;
    if (fit >= 0.99) return;
    el.style.fontSize = `${Math.max(FIT_MIN, fit)}em`;
    if (fit < FIT_MIN) el.dataset.wrap = "";
  });
};

// One running decode per label: a new one replaces it instead of stacking a second loop
const scrambles = new WeakMap<HTMLElement, number>();

// Decode flicker on a short label, settling one character per tick. Monospace, so no width change
function scramble(el: HTMLElement) {
  if (reducedMotion.matches) return;
  cancelAnimationFrame(scrambles.get(el) ?? 0);
  const text = (el.dataset.scramble ||= el.textContent ?? "");
  const start = performance.now();
  const tick = (now: number) => {
    // A frame's timestamp can be earlier than `start`, so the elapsed time is floored at zero
    const settled = Math.min(text.length, Math.floor(Math.max(0, now - start) / SCRAMBLE_TICK_MS));
    el.textContent = text.slice(0, settled) + text.slice(settled).replace(/\S/g, () => glyphs(1));
    if (settled < text.length) scrambles.set(el, requestAnimationFrame(tick));
  };
  scrambles.set(el, requestAnimationFrame(tick));
}

// Type a value into its overlay with up to three scrambled glyphs at the head; the count
// follows the typing speed. The real value sits underneath and holds the space, so nothing
// moves while it types. Returns a stop function
function typeInto(el: HTMLElement, text: string, delay: number) {
  const [done, head] = el.children as unknown as [HTMLElement, HTMLElement];
  if (reducedMotion.matches) {
    done.textContent = text;
    return () => {};
  }
  const start = performance.now() + delay;
  let last = 0;
  let frame = requestAnimationFrame(function tick(now) {
    const p = quartOut(Math.min(1, Math.max(0, (now - start) / TYPE_MS)));
    const typed = Math.round(p * text.length);
    const churn =
      typed < text.length ? Math.min(typed, 3, Math.max(1, Math.ceil((p - last) * 300))) : 0;
    done.textContent = text.slice(0, typed - churn);
    head.textContent = glyphs(churn);
    last = p;
    if (p < 1) frame = requestAnimationFrame(tick);
  });
  return () => cancelAnimationFrame(frame);
}

// The rows close up, as far as ROW_GAP_MIN, when that is what it takes for the whole page to fit
// the window; where it could not fit anyway (a phone) they keep the stylesheet's gap
const ROW_GAP_MIN_REM = 1;

const fitRows = (list: HTMLElement) => {
  list.style.rowGap = "";
  const root = document.documentElement;
  const over = root.scrollHeight - root.clientHeight;
  const gaps = new Set(Array.from(list.children, (el) => (el as HTMLElement).offsetTop)).size - 1;
  if (over <= 0 || gaps < 1) return;
  const gap = parseFloat(getComputedStyle(list).rowGap) - over / gaps;
  if (gap >= ROW_GAP_MIN_REM * parseFloat(getComputedStyle(root).fontSize))
    list.style.rowGap = `${Math.floor(gap)}px`;
};

function ProjectsApp() {
  const [filter, setFilter] = createSignal<AuthorshipFilter>("all");
  const shown = (p: ProjectEntry) => filter() === "all" || p.authorship === filter();

  const nameEls: HTMLElement[] = [];
  const typedEls: HTMLElement[][] = PROJECTS.map(() => []);
  let listEl: HTMLUListElement | undefined;
  const btnEls: HTMLElement[] = [];
  let countEl: HTMLSpanElement | undefined;

  // The shown / total readout re-decodes on every filter change, like a console counter
  // re-acquiring. Written by hand because the decode owns the element's text
  createEffect(() => {
    const text = `${pad2(countOf(filter()))} / ${pad2(PROJECTS.length)}`;
    if (!countEl) return;
    countEl.textContent = countEl.dataset.scramble = text;
    scramble(countEl);
  });

  onMount(() => {
    // The room for a name follows the board's width, the room for the rows the window's height
    const fit = () => {
      fitNames(nameEls);
      if (listEl) fitRows(listEl);
    };
    fit();
    // Fitting changes the board's own height, so it runs a frame after the observer reports, not
    // inside it (that would be a resize loop)
    let frame = 0;
    const refit = new ResizeObserver(() => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(fit);
    });
    if (listEl) refit.observe(listEl);
    window.addEventListener("resize", fit);
    const stops = PROJECTS.flatMap((p, i) =>
      FIELDS.map((field, f) =>
        typeInto(
          typedEls[i]![f]!,
          field.value(p),
          FIELDS_AT_MS + i * STAGGER_MS + f * TYPE_STAGGER_MS,
        ),
      ),
    );
    // Each button decodes its label as its frame lands
    const timers = btnEls.map((el, i) =>
      window.setTimeout(() => scramble(el), BTN_AT_MS + i * STAGGER_MS),
    );
    onCleanup(() => {
      refit.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", fit);
      for (const stop of stops) stop();
      for (const timer of timers) window.clearTimeout(timer);
    });
  });

  return (
    <HudShell activePage="projects" fullBleed>
      <div class="projects-console">
        <div class="projects-ruler-top" aria-hidden="true" />
        <div class="projects-ruler-left" aria-hidden="true" />

        {/* Top Dense NERV Hazard & Telemetry Rail */}
        <header class="projects-rail">
          <div class="projects-rail__hazard" aria-hidden="true" />
          <div class="projects-rail__bar">
            <h1 class="projects-rail__stamp">
              <span lang="ja">開発案件</span> // PROJECTS
            </h1>
            <div class="projects-filter" role="toolbar" aria-label="Filter projects by authorship">
              <For each={FILTERS}>
                {(cls) => (
                  <button
                    type="button"
                    class="projects-filter__btn"
                    data-auth={cls === "all" ? undefined : cls}
                    aria-pressed={filter() === cls}
                    onClick={() => setFilter(cls)}
                  >
                    {cls === "all" ? "ALL" : AUTHORSHIP_LABELS[cls]}
                    <b>{pad2(countOf(cls))}</b>
                  </button>
                )}
              </For>
            </div>
            <span class="projects-rail__jp" aria-hidden="true">
              立入禁止
            </span>
          </div>
        </header>

        <section class="works-rack" aria-label="Projects">
          <div class="works-rack__bar">
            <span class="works-rack__title">
              <span class="works-rack__led" />
              WORKS INDEX // <span lang="ja">案件一覧</span>
            </span>
            {/* The decoding readout is for the eye; the plain count below is what gets announced */}
            <span ref={countEl} class="works-rack__count" aria-hidden="true" />
            <span class="sr-only" role="status">
              {countOf(filter())} of {PROJECTS.length} shown
            </span>
          </div>
          {/* Three cells of the hex lattice that light in turn */}
          <span class="works-rack__cell" aria-hidden="true" />
          <span class="works-rack__cell" aria-hidden="true" />
          <span class="works-rack__cell" aria-hidden="true" />

          <ul ref={listEl} class="works">
            <For each={PROJECTS}>
              {(entry, i) => (
                <li
                  class="work"
                  data-auth={entry.authorship}
                  data-off={!shown(entry)}
                  // Filtered out: dimmed, and out of the Tab order, pointer reach and the reading order
                  inert={!shown(entry)}
                  style={{ "--i": i() }}
                >
                  {/* The item is the size container; this is the layout inside it */}
                  <div class="work__body">
                    <small class="work__id" aria-hidden="true">
                      <b>{entry.code}</b>
                    </small>

                    <h2 class="work__title">
                      <a
                        href={entry.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        // VISIT REPO below is the one keyboard stop per project; this is the same link.
                        tabindex="-1"
                      >
                        <span ref={(el) => (nameEls[i()] = el)}>{spacedName(entry.name)}</span>
                      </a>
                    </h2>

                    {/* Connector from the title frame to the fields: a lead and a dot */}
                    <span class="work__wire" aria-hidden="true" />

                    <dl class="work__fields">
                      <For each={FIELDS}>
                        {(field, f) => (
                          <div class="work__field" style={{ "--f": f() }}>
                            <dt>{field.label}:</dt>
                            <dd>
                              {/* The value itself holds the space and is what gets read out; the
                                typed copy sits on top of it */}
                              <span class="work__value">{field.value(entry)}</span>
                              <span
                                ref={(el) => (typedEls[i()]![f()] = el)}
                                class="work__typed"
                                aria-hidden="true"
                              >
                                <span />
                                <b />
                              </span>
                            </dd>
                          </div>
                        )}
                      </For>
                    </dl>

                    <a
                      class="work__btn"
                      href={entry.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Visit repo: ${entry.name}`}
                      // The label decodes again when the pointer arrives and on each press
                      onPointerEnter={() => scramble(btnEls[i()]!)}
                      onPointerDown={() => scramble(btnEls[i()]!)}
                    >
                      <span ref={(el) => (btnEls[i()] = el)} data-scramble aria-hidden="true">
                        VISIT REPO
                      </span>
                    </a>
                  </div>
                </li>
              )}
            </For>
          </ul>
        </section>
      </div>
    </HudShell>
  );
}

const root = document.getElementById("app");
if (root) {
  const dispose = render(() => <ProjectsApp />, root);
  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      dispose();
      root.innerHTML = "";
    });
  }
}
