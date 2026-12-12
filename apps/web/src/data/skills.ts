import type { SkillCategoryId, SkillEntry } from "@portfolio/shared";

export interface SkillSection {
  id: SkillCategoryId;
  code: string;
  label: string;
  items: SkillEntry[];
}

export const SKILL_SECTIONS: SkillSection[] = [
  {
    id: "languages",
    code: "SEC-01",
    label: "Core Languages",
    items: [
      {
        id: "python",
        name: "Python",
        category: "languages",
        animationId: "python-slither",
        notes: "Slithering blue/gold python scene planned in PixiJS.",
      },
      {
        id: "kotlin",
        name: "Kotlin",
        category: "languages",
        animationId: "kotlin-munch",
        notes: "Kotlin wedge munching the Android mascot.",
      },
      {
        id: "cpp",
        name: "C / C++",
        category: "languages",
        animationId: "cpp-factory",
        notes: "Industrial factory pumping smoke.",
      },
      {
        id: "rust",
        name: "Rust",
        category: "languages",
        animationId: "rust-supercar",
        notes: "Rust-brown supercar blasting across the grid.",
      },
      {
        id: "nim",
        name: "Nim",
        category: "languages",
        animationId: "nim-crown",
        notes: "Regal crown animation.",
      },
      {
        id: "jsts",
        name: "JavaScript / TypeScript",
        category: "languages",
        animationId: "jsts-glyph",
      },
      {
        id: "zig",
        name: "Zig",
        category: "languages",
        animationId: "zig-bolt",
      },
      {
        id: "go",
        name: "Go",
        category: "languages",
        animationId: "go-gopher",
        notes: "Animated Go mascot.",
      },
    ],
  },
  {
    id: "cicd",
    code: "SEC-02",
    label: "CI/CD & Systems Tooling",
    items: [
      { id: "git", name: "Git", category: "cicd" },
      { id: "docker", name: "Docker", category: "cicd" },
      { id: "linux", name: "Linux", category: "cicd" },
      { id: "matlab", name: "MATLAB", category: "cicd" },
    ],
  },
  {
    id: "databases",
    code: "SEC-03",
    label: "Databases",
    items: [
      { id: "mongodb", name: "MongoDB", category: "databases" },
      { id: "postgresql", name: "PostgreSQL", category: "databases" },
      { id: "redis", name: "Redis", category: "databases" },
      { id: "firestore", name: "Firestore", category: "databases" },
      { id: "rocksdb", name: "RocksDB", category: "databases" },
      { id: "spacetimedb", name: "SpacetimeDB", category: "databases" },
    ],
  },
  {
    id: "blockchain",
    code: "SEC-04",
    label: "Blockchain",
    items: [
      { id: "substrate", name: "Substrate", category: "blockchain" },
      { id: "elrond", name: "Elrond SDK", category: "blockchain" },
      { id: "anchor", name: "Anchor", category: "blockchain" },
      { id: "pinocchio", name: "Pinocchio (Solana)", category: "blockchain" },
      { id: "cosmwasm", name: "CosmWASM", category: "blockchain" },
      { id: "move", name: "Move", category: "blockchain" },
      { id: "icp", name: "Internet Computer", category: "blockchain" },
    ],
  },
  {
    id: "webdev",
    code: "SEC-05",
    label: "Web Development",
    items: [
      { id: "axum", name: "Axum", category: "webdev" },
      { id: "diesel", name: "Diesel", category: "webdev" },
      { id: "seaorm", name: "SeaORM", category: "webdev" },
      { id: "prisma", name: "Prisma", category: "webdev" },
      { id: "nextjs", name: "Next.js", category: "webdev" },
      { id: "fastify", name: "Fastify", category: "webdev" },
      { id: "fastapi", name: "FastAPI", category: "webdev" },
      { id: "leptos", name: "Leptos", category: "webdev" },
      { id: "react", name: "React", category: "webdev" },
      { id: "solidjs", name: "SolidJS", category: "webdev" },
      { id: "tailwind", name: "Tailwind", category: "webdev" },
    ],
  },
  {
    id: "android",
    code: "SEC-06",
    label: "Android & Low-Level Mobile",
    items: [
      { id: "flutter", name: "Flutter", category: "android" },
      { id: "compose", name: "Jetpack Compose", category: "android" },
      { id: "linux-kernel", name: "Linux Kernel Development", category: "android" },
      { id: "bootloader", name: "Bootloader Development", category: "android" },
      { id: "aosp", name: "AOSP Development", category: "android" },
    ],
  },
  {
    id: "ai",
    code: "SEC-07",
    label: "Artificial Intelligence",
    items: [
      { id: "pytorch", name: "PyTorch", category: "ai" },
      { id: "tensorflow", name: "TensorFlow", category: "ai" },
      { id: "scikit-learn", name: "scikit-learn", category: "ai" },
      { id: "diffusers", name: "diffusers", category: "ai" },
    ],
  },
  {
    id: "misc",
    code: "SEC-08",
    label: "MISC (Informal)",
    items: [
      { id: "java", name: "Java", category: "misc" },
      { id: "opengl", name: "OpenGL", category: "misc" },
      { id: "elixir", name: "Elixir", category: "misc" },
      { id: "webgpu", name: "WebGPU", category: "misc" },
      { id: "cuda", name: "CUDA", category: "misc" },
      { id: "cutlass", name: "CUTLASS", category: "misc" },
    ],
  },
];
