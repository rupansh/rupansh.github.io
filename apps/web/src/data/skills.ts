import type { SkillCategoryId, SkillEntry } from "@portfolio/shared";

export interface SkillSection {
  id: SkillCategoryId;
  code: string;
  label: string;
  jpLabel: string;
  /** Default PixiJS schematic scene used when a skill in this section has no bespoke animation. */
  fallbackScene: string;
  items: SkillEntry[];
}

export const SKILL_SECTIONS: SkillSection[] = [
  {
    id: "languages",
    code: "SEC-01",
    label: "Languages",
    jpLabel: "主要言語",
    fallbackScene: "python-slither",
    items: [
      {
        id: "python",
        code: "PY-01",
        name: "Python",
        category: "languages",
        animationId: "python-slither",
        projects: [
          {
            name: "cmapss_rul",
            url: "https://github.com/rupansh/cmapss_rul",
            authorship: "human",
          },
          {
            name: "anima-trainer-sm120",
            url: "https://github.com/rupansh/anima-trainer-sm120",
            authorship: "vibe",
          },
        ],
      },
      {
        id: "kotlin",
        code: "KT-02",
        name: "Kotlin",
        category: "languages",
        animationId: "kotlin-munch",
        projects: [
          {
            name: "generic-ota-app",
            url: "https://github.com/rupansh/generic-ota-app",
            authorship: "human",
          },
          {
            name: "NFS-SAF",
            url: "https://github.com/rupansh/NFS-SAF",
            authorship: "vibe",
          },
        ],
      },
      {
        id: "cpp",
        code: "CC-03",
        name: "C / C++",
        category: "languages",
        animationId: "cpp-factory",
        projects: [
          {
            name: "ChimeraKernelProject",
            url: "https://github.com/ChimeraKernelProject",
            authorship: "human",
          },
          {
            name: "edk2-beryllium",
            url: "https://github.com/rupansh/edk2-beryllium",
            authorship: "human",
          },
          {
            name: "edk2-land",
            url: "https://github.com/rupansh/edk2-land",
            authorship: "human",
          },
          {
            name: "helios",
            url: "https://github.com/winboat-org/helios",
            authorship: "vibe",
          },
        ],
      },
      {
        id: "rust",
        code: "RS-04",
        name: "Rust",
        category: "languages",
        animationId: "rust-supercar",
        projects: [
          {
            name: "shredcaster",
            url: "https://github.com/Overclock-Validator/shredcaster",
            authorship: "human",
          },
          {
            name: "batmon",
            url: "https://github.com/rupansh/batmon",
            authorship: "human",
          },
          {
            name: "kilogramme-tbd",
            url: "https://github.com/rupansh/kilogramme-tbd",
            authorship: "human",
          },
          {
            name: "csgo-external-rust",
            url: "https://github.com/rupansh/csgo-external-rust",
            authorship: "human",
          },
          {
            name: "passmenu-rs",
            url: "https://github.com/rupansh/passmenu-rs",
            authorship: "human",
          },
          {
            name: "lightbringer",
            url: "https://github.com/Overclock-Validator/lightbringer",
            authorship: "ai-assisted",
          },
          {
            name: "helios",
            url: "https://github.com/winboat-org/helios",
            authorship: "vibe",
          },
        ],
      },
      {
        id: "nim",
        code: "NM-05",
        name: "Nim",
        category: "languages",
        animationId: "nim-crown",
      },
      {
        id: "jsts",
        code: "TS-06",
        name: "JavaScript / TypeScript",
        category: "languages",
        animationId: "jsts-glyph",
        projects: [
          {
            name: "rupansh.github.io",
            url: "https://github.com/rupansh/rupansh.github.io",
            authorship: "vibe",
          },
          {
            name: "YuanshenServer",
            url: "https://github.com/rupansh/YuanshenServer",
            authorship: "human",
          },
        ],
      },
      {
        id: "zig",
        code: "ZG-07",
        name: "Zig",
        category: "languages",
        animationId: "zig-bolt",
        projects: [
          {
            name: "zig-ukistub",
            url: "https://github.com/rupansh/zig-ukistub",
            authorship: "human",
          },
          {
            name: "pszigx",
            url: "https://github.com/rupansh/pszigx",
            authorship: "human",
          },
        ],
      },
      {
        id: "go",
        code: "GO-08",
        name: "Go",
        category: "languages",
        animationId: "go-gopher",
      },
    ],
  },
  {
    id: "cicd",
    code: "SEC-02",
    label: "DevOps",
    jpLabel: "開発運用",
    fallbackScene: "cat-cicd",
    items: [
      { id: "git", code: "DO-01", name: "Git", category: "cicd" },
      {
        id: "docker",
        code: "DO-02",
        name: "Docker",
        category: "cicd",
        animationId: "docker-containers",
      },
      {
        id: "linux",
        code: "DO-03",
        name: "Linux",
        category: "cicd",
        animationId: "linux-tux",
      },
      {
        id: "matlab",
        code: "DO-04",
        name: "MATLAB",
        category: "cicd",
        animationId: "matlab-membrane",
      },
      {
        id: "nixos",
        code: "DO-05",
        name: "NixOS",
        category: "cicd",
        animationId: "nixos-snowflake",
      },
    ],
  },
  {
    id: "databases",
    code: "SEC-03",
    label: "Database",
    jpLabel: "記憶装置",
    fallbackScene: "cat-databases",
    items: [
      { id: "mongodb", code: "DB-01", name: "MongoDB", category: "databases" },
      { id: "postgresql", code: "DB-02", name: "PostgreSQL", category: "databases" },
      { id: "redis", code: "DB-03", name: "Redis", category: "databases" },
      { id: "firestore", code: "DB-04", name: "Firestore", category: "databases" },
      { id: "rocksdb", code: "DB-05", name: "RocksDB", category: "databases" },
      { id: "spacetimedb", code: "DB-06", name: "SpacetimeDB", category: "databases" },
    ],
  },
  {
    id: "blockchain",
    code: "SEC-04",
    label: "Blockchain",
    jpLabel: "分散台帳",
    fallbackScene: "cat-blockchain",
    items: [
      { id: "substrate", code: "BC-01", name: "Substrate", category: "blockchain" },
      { id: "elrond", code: "BC-02", name: "Elrond SDK", category: "blockchain" },
      {
        id: "anchor",
        code: "BC-03",
        name: "Anchor (Solana)",
        category: "blockchain",
        animationId: "solana-pulse",
      },
      {
        id: "pinocchio",
        code: "BC-04",
        name: "Pinocchio (Solana)",
        category: "blockchain",
        animationId: "solana-pulse",
      },
      { id: "cosmwasm", code: "BC-05", name: "CosmWASM", category: "blockchain" },
      { id: "move", code: "BC-06", name: "Move", category: "blockchain" },
      { id: "icp", code: "BC-07", name: "Internet Computer", category: "blockchain" },
      { id: "solidity", code: "BC-08", name: "Solidity", category: "blockchain" },
    ],
  },
  {
    id: "webdev",
    code: "SEC-05",
    label: "Web Dev",
    jpLabel: "通信網開発",
    fallbackScene: "cat-webdev",
    items: [
      { id: "axum", code: "WB-01", name: "Axum", category: "webdev" },
      { id: "diesel", code: "WB-02", name: "Diesel", category: "webdev" },
      { id: "seaorm", code: "WB-03", name: "SeaORM", category: "webdev" },
      { id: "prisma", code: "WB-04", name: "Prisma", category: "webdev" },
      { id: "nextjs", code: "WB-05", name: "Next.js", category: "webdev" },
      { id: "fastify", code: "WB-06", name: "Fastify", category: "webdev" },
      { id: "fastapi", code: "WB-07", name: "FastAPI", category: "webdev" },
      { id: "leptos", code: "WB-08", name: "Leptos", category: "webdev" },
      { id: "react", code: "WB-09", name: "React", category: "webdev" },
      { id: "solidjs", code: "WB-10", name: "SolidJS", category: "webdev" },
      { id: "tailwind", code: "WB-11", name: "Tailwind", category: "webdev" },
    ],
  },
  {
    id: "android",
    code: "SEC-06",
    label: "Android",
    jpLabel: "端末低層制御",
    fallbackScene: "cat-android",
    items: [
      { id: "flutter", code: "AN-01", name: "Flutter", category: "android" },
      { id: "compose", code: "AN-02", name: "Jetpack Compose", category: "android" },
      {
        id: "linux-kernel",
        code: "AN-03",
        name: "Linux Kernel Development",
        category: "android",
        animationId: "linux-tux-builder",
      },
      { id: "bootloader", code: "AN-04", name: "Bootloader Development", category: "android" },
      {
        id: "aosp",
        code: "AN-05",
        name: "AOSP Development",
        category: "android",
        animationId: "aosp-cogs",
      },
    ],
  },
  {
    id: "ai",
    code: "SEC-07",
    label: "Artificial Intelligence",
    jpLabel: "人工知能解析",
    fallbackScene: "cat-ai",
    items: [
      {
        id: "pytorch",
        code: "AI-01",
        name: "PyTorch",
        category: "ai",
        animationId: "ai-pytorch",
      },
      {
        id: "tensorflow",
        code: "AI-02",
        name: "TensorFlow",
        category: "ai",
        animationId: "ai-tensorflow",
      },
      {
        id: "scikit-learn",
        code: "AI-03",
        name: "scikit-learn",
        category: "ai",
        animationId: "ai-sklearn",
      },
      {
        id: "diffusers",
        code: "AI-04",
        name: "diffusers",
        category: "ai",
        animationId: "ai-diffusers",
      },
    ],
  },
  {
    id: "misc",
    code: "SEC-08",
    label: "MISC (Informal)",
    jpLabel: "実験・周辺領域",
    fallbackScene: "cat-misc",
    items: [
      { id: "java", code: "MS-01", name: "Java", category: "misc" },
      { id: "opengl", code: "MS-02", name: "OpenGL", category: "misc" },
      { id: "elixir", code: "MS-03", name: "Elixir", category: "misc" },
      { id: "webgpu", code: "MS-04", name: "WebGPU", category: "misc" },
      { id: "cuda", code: "MS-05", name: "CUDA", category: "misc" },
      { id: "cutlass", code: "MS-06", name: "CUTLASS", category: "misc" },
    ],
  },
];

export const TOTAL_SKILLS_COUNT = SKILL_SECTIONS.reduce((acc, s) => acc + s.items.length, 0);
