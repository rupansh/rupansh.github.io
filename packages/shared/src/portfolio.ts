export type AuthorshipClass = "human" | "vibe" | "ai-assisted";

export type SkillCategoryId =
  "languages" | "cicd" | "databases" | "blockchain" | "webdev" | "android" | "ai" | "misc";

export interface SkillProjectRef {
  name: string;
  url?: string;
  summary?: string;
  authorship: AuthorshipClass;
}

export interface SkillEntry {
  id: string;
  name: string;
  category: SkillCategoryId;
  /** Short hardware code displayed in the CRT switch key (e.g. PY-01). */
  code?: string;
  /** Key identifying a custom PixiJS 2D animation scene, if any. */
  animationId?: string;
  notes?: string;
  projects?: SkillProjectRef[];
}

export interface MajorProject {
  id: string;
  name: string;
  tagline: string;
  authorship: AuthorshipClass;
  stack: string[];
  repoUrl?: string;
  liveUrl?: string;
  /** Presentation variant identifier for unique per-project layouts. */
  presentationVariant: string;
}
