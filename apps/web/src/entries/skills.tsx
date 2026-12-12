import { createSignal, For, onCleanup, onMount, Show, untrack } from "solid-js";
import { render } from "solid-js/web";
import { HudShell } from "../components/HudShell.tsx";
import { SKILL_SECTIONS } from "../data/skills.ts";
import type { SkillStageHandle } from "../scenes/skill-stage.ts";
import "../styles/main.scss";
import "../styles/pages.scss";

function SkillsApp() {
  let stageRef: HTMLDivElement | undefined;
  let stageHandle: SkillStageHandle | undefined;

  const [expanded, setExpanded] = createSignal<Record<string, boolean>>({
    languages: true,
    webdev: true,
  });
  const [selectedSkill, setSelectedSkill] = createSignal<string>("python");
  const [activeAnimLabel, setActiveAnimLabel] = createSignal<string>("python-slither");

  const toggleSection = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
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
          stageHandle.setActiveSkill(untrack(activeAnimLabel));
        })
        .catch(() => {
          // PixiJS stage gracefully degrades if canvas/WebGL unavailable.
        });
    }

    onCleanup(() => {
      cancelled = true;
      stageHandle?.dispose();
    });
  });

  const handleSelectSkill = (id: string, animationId?: string) => {
    setSelectedSkill(id);
    const anim = animationId ?? id;
    setActiveAnimLabel(anim);
    stageHandle?.setActiveSkill(animationId);
  };

  return (
    <HudShell activePage="skills">
      <header class="page-header">
        <h1 class="display-title">02 // Skill & Language Matrix</h1>
        <p>
          Expandable sections with dedicated PixiJS 2D animations per language and project
          authorship telemetry (<code>human</code> / <code>vibe</code> / <code>mixed</code>).
        </p>
      </header>

      <section class="magi-frame skills-stage" aria-label="2D Skill Animation Stage">
        <div class="skills-stage__bar">
          <span>PIXI.JS 2D STAGE // ACTIVE SIGNAL</span>
          <span>SCENE: {activeAnimLabel()}</span>
        </div>
        <div ref={stageRef} class="skills-stage__canvas" />
      </section>

      <div class="skill-sections">
        <For each={SKILL_SECTIONS}>
          {(section) => {
            const isOpen = () => Boolean(expanded()[section.id]);
            return (
              <section class="magi-frame skill-section">
                <button
                  type="button"
                  class="skill-section__toggle"
                  aria-expanded={isOpen()}
                  onClick={() => toggleSection(section.id)}
                >
                  <span>
                    {section.code} // {section.label} ({section.items.length})
                  </span>
                  <span>{isOpen() ? "[-]" : "[+]"}</span>
                </button>

                <Show when={isOpen()}>
                  <div class="skill-section__grid">
                    <For each={section.items}>
                      {(skill) => (
                        <button
                          type="button"
                          class="skill-chip"
                          data-active={selectedSkill() === skill.id}
                          onClick={() => handleSelectSkill(skill.id, skill.animationId)}
                        >
                          <span class="skill-chip__name">{skill.name}</span>
                          <Show when={skill.notes}>
                            {(note) => <span class="skill-chip__note">{note()}</span>}
                          </Show>
                        </button>
                      )}
                    </For>
                  </div>
                </Show>
              </section>
            );
          }}
        </For>
      </div>
    </HudShell>
  );
}

const root = document.getElementById("app");
if (root) {
  render(() => <SkillsApp />, root);
}
