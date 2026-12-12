import type { AuthorshipClass, SkillEntry } from "@portfolio/shared";
import { createMemo, createSignal, For, onCleanup, onMount, Show, untrack } from "solid-js";
import { render } from "solid-js/web";
import { HudShell } from "../components/HudShell.tsx";
import { SKILL_SECTIONS, type SkillSection, TOTAL_SKILLS_COUNT } from "../data/skills.ts";
import type { SkillStageHandle } from "../scenes/skill-stage.ts";
import "../styles/main.scss";
import "../styles/skills.scss";

type AuthorshipFilter = "all" | AuthorshipClass;

const CORE_LANGUAGES = SKILL_SECTIONS[0]!.items;

const AUTHORSHIP_LABELS: Record<AuthorshipClass, string> = {
  human: "HUMAN",
  "ai-assisted": "AI-ASSISTED",
  vibe: "VIBE",
};

function findSkillWithSection(skillId: string): { skill: SkillEntry; section: SkillSection } {
  for (const section of SKILL_SECTIONS) {
    const found = section.items.find((item) => item.id === skillId);
    if (found) return { skill: found, section };
  }
  return { skill: CORE_LANGUAGES[0]!, section: SKILL_SECTIONS[0]! };
}

function SkillsApp() {
  let stageRef: HTMLDivElement | undefined;
  let stageHandle: SkillStageHandle | undefined;

  const [expandedSections, setExpandedSections] = createSignal<Record<string, boolean>>({
    languages: true,
    cicd: true,
    databases: true,
    blockchain: true,
    webdev: true,
    android: true,
    ai: true,
    misc: true,
  });
  const initialSkillParam = new URLSearchParams(window.location.search).get("skill");
  const initialSkillId = initialSkillParam
    ? findSkillWithSection(initialSkillParam).skill.id
    : "python";

  const [expandedSkills, setExpandedSkills] = createSignal<Record<string, boolean>>({});
  const [selectedSkillId, setSelectedSkillId] = createSignal<string>(initialSkillId);
  const [authFilter, setAuthFilter] = createSignal<AuthorshipFilter>("all");
  const [autoCycle, setAutoCycle] = createSignal<boolean>(false);
  const [stageReady, setStageReady] = createSignal<boolean>(false);

  const selectedEntry = createMemo(() => findSkillWithSection(selectedSkillId()));
  const activeSceneId = createMemo(() => {
    const { skill, section } = selectedEntry();
    return skill.animationId ?? section.fallbackScene;
  });

  const isLanguageSelected = createMemo(() => selectedEntry().section.id === "languages");

  const filteredSelectedProjects = createMemo(() => {
    if (!isLanguageSelected()) return [];
    const projects = selectedEntry().skill.projects ?? [];
    const f = authFilter();
    if (f === "all") return projects;
    return projects.filter((p) => p.authorship === f);
  });

  const skillMatchesFilter = (skill: SkillEntry): boolean => {
    const f = authFilter();
    if (f === "all" || skill.category !== "languages") return true;
    return Boolean(skill.projects?.some((p) => p.authorship === f));
  };

  const selectSkill = (skill: SkillEntry, section: SkillSection) => {
    setSelectedSkillId(skill.id);
    const sceneId = skill.animationId ?? section.fallbackScene;
    stageHandle?.setActiveSkill(sceneId);
  };

  const toggleSection = (id: string) => {
    setExpandedSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const setAllSections = (open: boolean) => {
    const next: Record<string, boolean> = {};
    for (const sec of SKILL_SECTIONS) {
      next[sec.id] = open;
    }
    setExpandedSections(next);
  };

  const toggleSkillDrawer = (skillId: string) => {
    setExpandedSkills((prev) => ({ ...prev, [skillId]: !prev[skillId] }));
  };

  onMount(() => {
    let cancelled = false;

    if (stageRef) {
      void import("../scenes/skill-stage.ts")
        .then((mod) => mod.mountSkillStage(stageRef!))
        .then((handle) => {
          if (cancelled) {
            handle.dispose();
            return;
          }
          stageHandle = handle;
          stageHandle.setActiveSkill(untrack(activeSceneId));
          setStageReady(true);
        })
        .catch(() => {
          // PixiJS stage degrades cleanly if WebGL/Canvas is unavailable.
        });
    }

    const cycleTimer = window.setInterval(() => {
      if (!untrack(autoCycle)) return;
      const curId = untrack(selectedSkillId);
      const curIdx = CORE_LANGUAGES.findIndex((s) => s.id === curId);
      const next = CORE_LANGUAGES[(curIdx + 1) % CORE_LANGUAGES.length]!;
      selectSkill(next, SKILL_SECTIONS[0]!);
    }, 4500);

    onCleanup(() => {
      cancelled = true;
      window.clearInterval(cycleTimer);
      stageHandle?.dispose();
    });
  });

  return (
    <HudShell activePage="skills" fullBleed>
      <div class="skills-console">
        {/* 1990s CAD Millimeter Edge Rulers */}
        <div class="skills-ruler-top" aria-hidden="true" />
        <div class="skills-ruler-left" aria-hidden="true" />

        {/* Top Dense NERV Hazard & Telemetry Rail */}
        <header class="skills-rail">
          <div class="skills-rail__hazard" aria-hidden="true" />
          <div class="skills-rail__bar">
            <h1 class="skills-rail__stamp">技術解析 // SKILLS</h1>
            <span class="skills-rail__cell">
              SECTORS: <b>0{SKILL_SECTIONS.length}</b>
            </span>
            <span class="skills-rail__cell">
              MODULES: <b>{TOTAL_SKILLS_COUNT}</b>
            </span>
            <span class="skills-rail__cell">
              STAGE: <b>{stageReady() ? "ONLINE" : "INIT"}</b>
            </span>
            <span class="skills-rail__cell skills-rail__cell--wide">
              ACTIVE: <b>{selectedEntry().skill.code ?? selectedEntry().skill.id.toUpperCase()}</b>{" "}
              // {selectedEntry().skill.name.toUpperCase()}
            </span>
            <span class="skills-rail__jp" aria-hidden="true">
              立入禁止
            </span>
          </div>
        </header>

        {/* Upper Split Hardware Workstation: CRT Optical Monitor + Active Module Telemetry */}
        <section class="skills-workstation" aria-label="Skill Visualizer and Module Inspector">
          {/* Left: Recessed CRT Optical Monitor + 8-Channel Language Switch Bank */}
          <div class="crt-rack skills-monitor">
            <div class="crt-rack__bar">
              <span class="crt-rack__title">
                <span class="crt-rack__led" data-on={stageReady()} />
                OPTICAL MONITOR // 言語動作解析
              </span>
              <div class="skills-monitor__controls">
                <span class="skills-monitor__scene">CH:{activeSceneId().toUpperCase()}</span>
                <button
                  type="button"
                  class="hw-btn hw-btn--xs"
                  data-active={autoCycle()}
                  onClick={() => setAutoCycle((v) => !v)}
                >
                  {autoCycle() ? "AUTO:ON" : "AUTO:OFF"}
                </button>
              </div>
            </div>

            <div class="skills-monitor__viewport">
              <div ref={stageRef} class="skills-monitor__canvas" />
              <Show when={activeSceneId() === "solana-pulse"}>
                <div class="skills-monitor__static-mark">
                  <img
                    src={`${import.meta.env.BASE_URL}logos/solanaLogoMark.svg`}
                    alt="Solana"
                    width={101}
                    height={88}
                    draggable={false}
                  />
                </div>
              </Show>
              <div class="skills-monitor__hud-tl" aria-hidden="true">
                {selectedEntry().section.code} // {selectedEntry().section.jpLabel}
              </div>
              <div class="skills-monitor__hud-br" aria-hidden="true">
                {selectedEntry().skill.name.toUpperCase()} · 60HZ
              </div>
            </div>

            {/* Direct 8-Channel Mechanical Push-Button Bank for Core Language Animations */}
            <div class="skills-channel-bank" role="group" aria-label="Language animations">
              <For each={CORE_LANGUAGES}>
                {(lang) => (
                  <button
                    type="button"
                    class="channel-key"
                    data-active={selectedSkillId() === lang.id}
                    onClick={() => {
                      setAutoCycle(false);
                      selectSkill(lang, SKILL_SECTIONS[0]!);
                    }}
                  >
                    <span class="channel-key__code">{lang.code}</span>
                    <span class="channel-key__name">
                      {lang.id === "jsts" ? "JS / TS" : lang.name}
                    </span>
                  </button>
                )}
              </For>
            </div>
          </div>

          {/* Right: Active Target Spec Table & Linked Projects */}
          <aside class="crt-rack skills-inspector" aria-label="Selected Skill Dossier">
            <div class="crt-rack__bar">
              <span class="crt-rack__title">MODULE // 詳細</span>
              <span class="crt-rack__badge">{selectedEntry().section.code}</span>
            </div>

            <div class="skills-inspector__body">
              <div class="skills-inspector__head">
                <div>
                  <span class="skills-inspector__code">
                    {selectedEntry().skill.code ?? "MOD-00"} //{" "}
                    {selectedEntry().section.label.toUpperCase()}
                  </span>
                  <h2 class="skills-inspector__name">{selectedEntry().skill.name}</h2>
                </div>
                <span
                  class="skills-inspector__mode"
                  data-bespoke={Boolean(selectedEntry().skill.animationId)}
                >
                  {selectedEntry().skill.animationId ? "2D: CUSTOM" : "2D: GRID"}
                </span>
              </div>

              <table class="skills-spec-table">
                <tbody>
                  <tr>
                    <th>SECTOR</th>
                    <td>
                      {selectedEntry().section.code} · {selectedEntry().section.label.toUpperCase()}
                    </td>
                  </tr>
                  <tr>
                    <th>CHANNEL</th>
                    <td>{activeSceneId().toUpperCase()}</td>
                  </tr>
                  <Show when={isLanguageSelected()}>
                    <tr>
                      <th>PROJECTS</th>
                      <td>{filteredSelectedProjects().length}</td>
                    </tr>
                  </Show>
                </tbody>
              </table>

              <Show when={isLanguageSelected()}>
                <div class="skills-inspector__subhead">
                  <span>PROJECTS // 実績</span>
                  <span>{filteredSelectedProjects().length}</span>
                </div>

                <Show
                  when={filteredSelectedProjects().length > 0}
                  fallback={
                    <div class="skills-inspector__empty">
                      {authFilter() === "all"
                        ? "0 PROJECTS"
                        : `0 [${authFilter().toUpperCase()}] PROJECTS`}
                    </div>
                  }
                >
                  <ul class="project-ref-list">
                    <For each={filteredSelectedProjects()}>
                      {(proj) => (
                        <li class="project-ref">
                          <div class="project-ref__top">
                            <Show
                              when={proj.url}
                              fallback={<strong class="project-ref__name">{proj.name}</strong>}
                            >
                              {(href) => (
                                <a
                                  class="project-ref__name project-ref__link"
                                  href={href()}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {proj.name} ↗
                                </a>
                              )}
                            </Show>
                            <span class="auth-tag" data-auth={proj.authorship}>
                              {AUTHORSHIP_LABELS[proj.authorship]}
                            </span>
                          </div>
                          <Show when={proj.summary}>
                            <p class="project-ref__summary">{proj.summary}</p>
                          </Show>
                        </li>
                      )}
                    </For>
                  </ul>
                </Show>

                <div class="auth-legend" aria-label="Authorship tags">
                  <span class="auth-legend__title">TAGS:</span>
                  <For each={["human", "ai-assisted", "vibe"] as AuthorshipClass[]}>
                    {(cls) => (
                      <span class="auth-tag" data-auth={cls}>
                        {AUTHORSHIP_LABELS[cls]}
                      </span>
                    )}
                  </For>
                </div>
              </Show>
            </div>
          </aside>
        </section>

        {/* Global Rack Control & Authorship Filter Strip */}
        <div class="skills-toolbar" role="toolbar" aria-label="Skill matrix controls">
          <div class="skills-toolbar__group">
            <span class="skills-toolbar__label">SECTIONS:</span>
            <button type="button" class="hw-btn" onClick={() => setAllSections(true)}>
              [+] EXPAND ALL
            </button>
            <button type="button" class="hw-btn" onClick={() => setAllSections(false)}>
              [-] COLLAPSE ALL
            </button>
          </div>

          <div class="skills-toolbar__group">
            <span class="skills-toolbar__label">AUTHORSHIP:</span>
            <For each={["all", "human", "ai-assisted", "vibe"] as AuthorshipFilter[]}>
              {(cls) => (
                <button
                  type="button"
                  class="hw-btn"
                  data-active={authFilter() === cls}
                  data-auth={cls !== "all" ? cls : undefined}
                  onClick={() => setAuthFilter(cls)}
                >
                  {cls.toUpperCase()}
                </button>
              )}
            </For>
          </div>
        </div>

        {/* Lower Dense Multi-Rack Expandable Subsections (SEC-01 .. SEC-08) */}
        <div class="skill-racks">
          <For each={SKILL_SECTIONS}>
            {(section) => {
              const isOpen = () => Boolean(expandedSections()[section.id]);
              const matchCount = () => section.items.filter(skillMatchesFilter).length;

              return (
                <section
                  class="crt-rack skill-rack"
                  classList={{ "skill-rack--collapsed": !isOpen() }}
                >
                  <button
                    type="button"
                    class="crt-rack__bar skill-rack__toggle"
                    aria-expanded={isOpen()}
                    onClick={() => toggleSection(section.id)}
                  >
                    <span class="crt-rack__title">
                      <span class="skill-rack__code">{section.code}</span>
                      <span class="skill-rack__name">{section.label}</span>
                      <span class="skill-rack__jp">{section.jpLabel}</span>
                    </span>
                    <span class="skill-rack__meta">
                      <span class="skill-rack__count">
                        {authFilter() === "all" || section.id !== "languages"
                          ? `${section.items.length}`
                          : `${matchCount()}/${section.items.length}`}
                      </span>
                      <span class="skill-rack__switch">{isOpen() ? "−" : "+"}</span>
                    </span>
                  </button>

                  <Show when={isOpen()}>
                    <div class="skill-rack__grid">
                      <For each={section.items}>
                        {(skill) => {
                          const isSelected = () => selectedSkillId() === skill.id;
                          const isDrawerOpen = () => Boolean(expandedSkills()[skill.id]);
                          const matches = () => skillMatchesFilter(skill);
                          const hasProjects = () =>
                            section.id === "languages" && Boolean(skill.projects?.length);

                          return (
                            <div
                              class="skill-cell"
                              classList={{
                                "skill-cell--active": isSelected(),
                                "skill-cell--dim": !matches(),
                                "skill-cell--expanded": isDrawerOpen(),
                              }}
                            >
                              <div class="skill-cell__row">
                                <button
                                  type="button"
                                  class="skill-chip"
                                  data-active={isSelected()}
                                  onClick={() => {
                                    setAutoCycle(false);
                                    selectSkill(skill, section);
                                  }}
                                >
                                  <span class="skill-chip__head">
                                    <span class="skill-chip__code">
                                      {skill.code ?? section.code}
                                    </span>
                                    <span class="skill-chip__indicators">
                                      <Show when={skill.animationId}>
                                        <span class="skill-chip__anim-dot" />
                                      </Show>
                                      <Show when={hasProjects()}>
                                        <For each={skill.projects}>
                                          {(p) => (
                                            <span
                                              class="auth-pip"
                                              data-auth={p.authorship}
                                              title={`${p.name} (${p.authorship})`}
                                            />
                                          )}
                                        </For>
                                      </Show>
                                    </span>
                                  </span>
                                  <span class="skill-chip__name">{skill.name}</span>
                                </button>

                                <Show when={hasProjects()}>
                                  <button
                                    type="button"
                                    class="skill-cell__expand"
                                    aria-expanded={isDrawerOpen()}
                                    aria-label={`Toggle projects for ${skill.name}`}
                                    onClick={() => {
                                      selectSkill(skill, section);
                                      toggleSkillDrawer(skill.id);
                                    }}
                                  >
                                    {isDrawerOpen() ? "−" : "+"}
                                  </button>
                                </Show>
                              </div>

                              <Show when={isDrawerOpen() && hasProjects()}>
                                <div class="skill-cell__drawer">
                                  <ul class="skill-cell__projects">
                                    <For each={skill.projects}>
                                      {(proj) => (
                                        <li>
                                          <div class="skill-cell__proj-head">
                                            <Show
                                              when={proj.url}
                                              fallback={<span>{proj.name}</span>}
                                            >
                                              {(href) => (
                                                <a
                                                  class="skill-cell__proj-link"
                                                  href={href()}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                >
                                                  {proj.name} ↗
                                                </a>
                                              )}
                                            </Show>
                                            <span class="auth-tag" data-auth={proj.authorship}>
                                              {AUTHORSHIP_LABELS[proj.authorship]}
                                            </span>
                                          </div>
                                          <Show when={proj.summary}>
                                            <small>{proj.summary}</small>
                                          </Show>
                                        </li>
                                      )}
                                    </For>
                                  </ul>
                                </div>
                              </Show>
                            </div>
                          );
                        }}
                      </For>
                    </div>
                  </Show>
                </section>
              );
            }}
          </For>
        </div>
      </div>
    </HudShell>
  );
}

const root = document.getElementById("app");
if (root) {
  const dispose = render(() => <SkillsApp />, root);
  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      dispose();
      root.innerHTML = "";
    });
  }
}
