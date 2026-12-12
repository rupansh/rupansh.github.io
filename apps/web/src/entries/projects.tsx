import type { AuthorshipClass } from "@portfolio/shared";
import { createMemo, createSignal, For, Show } from "solid-js";
import { render } from "solid-js/web";
import { HudShell } from "../components/HudShell.tsx";
import "../styles/main.scss";
import "../styles/projects.scss";

type AuthorshipFilter = "all" | AuthorshipClass;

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
    description: null,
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

function ProjectsApp() {
  const [filter, setFilter] = createSignal<AuthorshipFilter>("all");

  const visibleProjects = createMemo(() => {
    const f = filter();
    if (f === "all") return PROJECTS;
    return PROJECTS.filter((p) => p.authorship === f);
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
            <h1 class="projects-rail__stamp">開発案件 // PROJECTS</h1>
            <span class="projects-rail__cell">
              TOTAL: <b>0{PROJECTS.length}</b>
            </span>
            <span class="projects-rail__cell">
              SHOWN: <b>0{visibleProjects().length}</b>
            </span>
            <span class="projects-rail__cell projects-rail__cell--wide">
              FILTER: <b>{filter().toUpperCase()}</b>
            </span>
            <span class="projects-rail__jp" aria-hidden="true">
              立入禁止
            </span>
          </div>
        </header>

        {/* Authorship Filter Toolbar */}
        <div class="projects-toolbar" role="toolbar" aria-label="Filter projects by authorship">
          <span class="projects-toolbar__label">AUTHORSHIP:</span>
          <div class="projects-toolbar__btns">
            <For each={["all", "human", "ai-assisted", "vibe"] as AuthorshipFilter[]}>
              {(cls) => (
                <button
                  type="button"
                  class="prj-btn"
                  data-active={filter() === cls}
                  data-auth={cls !== "all" ? cls : undefined}
                  onClick={() => setFilter(cls)}
                >
                  {cls.toUpperCase()}
                </button>
              )}
            </For>
          </div>
        </div>

        {/* Project Dossier Rack */}
        <section class="projects-rack" aria-label="Projects list">
          <div class="projects-rack__bar">
            <span class="projects-rack__title">
              <span class="projects-rack__led" />
              PROJECT INDEX // 主要案件
            </span>
            <span class="projects-rack__count">
              {visibleProjects().length} / {PROJECTS.length}
            </span>
          </div>

          <div class="projects-grid">
            <For each={visibleProjects()}>
              {(proj) => (
                <article class="project-card">
                  <div class="project-card__top">
                    <span class="project-card__code">{proj.code}</span>
                    <span class="project-card__slug">{proj.repoSlug}</span>
                    <span class="prj-auth" data-auth={proj.authorship}>
                      {AUTHORSHIP_LABELS[proj.authorship]}
                    </span>
                  </div>

                  <h2 class="project-card__title">
                    <a href={proj.repoUrl} target="_blank" rel="noopener noreferrer">
                      {proj.name}
                    </a>
                  </h2>

                  <Show when={proj.description}>
                    {(desc) => <p class="project-card__desc">{desc()}</p>}
                  </Show>

                  <div class="project-card__foot">
                    <div class="project-card__stack">
                      <For each={proj.stack}>
                        {(lang) => <span class="project-card__chip">{lang}</span>}
                      </For>
                    </div>
                    <a
                      class="prj-btn prj-btn--primary"
                      href={proj.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      GITHUB ↗
                    </a>
                  </div>
                </article>
              )}
            </For>
          </div>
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
