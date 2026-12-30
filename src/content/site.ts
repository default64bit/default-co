export interface SkillBar {
  readonly label: string;
  readonly level: number; // 0..10
  readonly years: string;
}

export interface ProfileData {
  readonly brand: string;
  readonly fullName: string;
  readonly handle: string;
  readonly avatarUrl: string;
  readonly role: string;
  readonly tagline: string;
  readonly location: string;
  readonly timezone: string;
  readonly availability: string;
  readonly cvPath: string;
  readonly cvFileName: string;
  readonly bio: readonly string[];
  readonly specs: ReadonlyArray<{ readonly key: string; readonly value: string }>;
  readonly skills: readonly SkillBar[];
  readonly lastUpdated: string;
}

export interface WorkHistoryEntry {
  readonly id: string;
  readonly commitHash: string;
  readonly branch: string;
  readonly period: string;
  readonly role: string;
  readonly company: string;
  readonly location: string;
  readonly summary: string;
  readonly highlights: readonly string[];
  readonly stack: readonly string[];
}

export interface PortfolioItem {
  readonly slug: string;
  readonly title: string;
  readonly tagline: string;
  readonly year: string;
  readonly status: "SHIPPED" | "ACTIVE" | "ARCHIVED";
  readonly role: string;
  readonly summary: string;
  readonly highlights: readonly string[];
  readonly stack: readonly string[];
  readonly metrics: ReadonlyArray<{ readonly label: string; readonly value: string }>;
  readonly liveUrl?: string;
  readonly repoUrl?: string;
}

export interface ContactData {
  readonly email: string;
  readonly githubUrl: string;
  readonly githubHandle: string;
  readonly linkedinUrl: string;
  readonly linkedinHandle: string;
  readonly timezone: string;
  readonly availability: string;
  readonly responseWindow: string;
}

export const PROFILE: ProfileData = {
  brand: "/Default",
  fullName: "Kasra Keshvardoost",
  handle: "default64bit",
  avatarUrl: "/profile-avatar.png",
  role: "Software Engineer",
  tagline: "Interactive systems, frontend architecture, and tactile web engineering.",
  location: "Remote · Global",
  timezone: "UTC+03:30",
  availability: "OPEN FOR SELECT ROLES & COLLABS",
  cvPath: "/cv/kasra-keshvardoost-cv.pdf",
  cvFileName: "Kasra-Keshvardoost-CV.pdf",
  bio: [
    "Software engineer crafting fast, resilient web applications, developer tools, and tactile digital interfaces.",
    "Obsessed with systems thinking, micro-interactions, accessible semantics, and turning complex products into joyful everyday instruments.",
  ],
  specs: [
    { key: "OS", value: "DefaultOS 64-bit (Next.js 16 + React 19)" },
    { key: "Host", value: "default.co // Interactive Console v1.0" },
    { key: "Shell", value: "dsh 4.2 (bash-compatible TUI)" },
    { key: "Focus", value: "TypeScript, React, 3D WebGL, Design Systems" },
    { key: "Location", value: "Remote · UTC+03:30" },
    { key: "Status", value: "Online — Shipping craft-grade software" },
  ],
  skills: [
    { label: "TypeScript / JS", level: 10, years: "7y+" },
    { label: "React / Next.js", level: 10, years: "6y+" },
    { label: "Design Systems", level: 9, years: "5y+" },
    { label: "WebGL / Three.js", level: 8, years: "4y+" },
    { label: "Node / Distributed", level: 8, years: "5y+" },
    { label: "Testing & DX", level: 9, years: "5y+" },
  ],
  lastUpdated: "2026-12-28",
};

export const WORK_HISTORY: readonly WorkHistoryEntry[] = [
  {
    id: "work-1",
    commitHash: "e94f2a1",
    branch: "HEAD -> main",
    period: "2024 — PRESENT",
    role: "Senior Frontend & Product Engineer",
    company: "Default Studio",
    location: "Remote",
    summary:
      "Leading architecture and tactile UI engineering for developer-first web platforms and real-time workspaces.",
    highlights: [
      "Architected a modular Next.js App Router design system serving 120k+ monthly active developers with sub-100ms interaction latency.",
      "Built GPU-accelerated interactive inspection canvases combining semantic HTML accessibility with WebGL2 visual pipelines.",
      "Established TDD vertical-slice standards and automated visual regression pipelines across core product surfaces.",
    ],
    stack: ["TypeScript", "Next.js", "React 19", "Three.js", "Tailwind CSS", "Vitest"],
  },
  {
    id: "work-2",
    commitHash: "7c31b04",
    branch: "tag: v2.4",
    period: "2022 — 2024",
    role: "Full-Stack Software Engineer",
    company: "Telemetry Cloud",
    location: "Remote",
    summary:
      "Designed and shipped high-throughput observability dashboards, query builders, and CLI workflows.",
    highlights: [
      "Rebuilt the live log streaming explorer, cutting client memory usage by 58% while rendering 60fps virtualized timelines.",
      "Authored a unified keyboard-first command palette and autocomplete engine adopted across 40+ internal views.",
      "Partnered with infrastructure teams to harden end-to-end API contracts and real-time alert pipelines.",
    ],
    stack: ["TypeScript", "React", "Node.js", "PostgreSQL", "GraphQL", "Playwright"],
  },
  {
    id: "work-3",
    commitHash: "3a8d9e2",
    branch: "tag: v1.0",
    period: "2020 — 2022",
    role: "Software Engineer",
    company: "Signalcraft Labs",
    location: "Hybrid",
    summary:
      "Built collaborative web tools, component libraries, and zero-downtime static publishing pipelines.",
    highlights: [
      "Delivered a multi-tenant static storefront engine scoring 99+ across Lighthouse Performance, SEO, and Accessibility.",
      "Created accessible keyboard navigation primitives and motion choreography tokens shared by 4 engineering squads.",
      "Mentored junior engineers on clean TypeScript domain modeling and automated integration testing.",
    ],
    stack: ["TypeScript", "React", "Node.js", "CSS Architecture", "Jest"],
  },
];

export const PORTFOLIOS: readonly PortfolioItem[] = [
  {
    slug: "default-console",
    title: "/Default Hardware Console",
    tagline: "Retro-modern 3D interactive personal terminal backed by SSG routes.",
    year: "2026",
    status: "ACTIVE",
    role: "Creator & Systems Engineer",
    summary:
      "A procedural Three.js hardware console running a real bash-compatible TUI beneath a WebGL2 CRT glass shader, built on statically generated Next.js App Router routes.",
    highlights: [
      "Hybrid orthographic PBR 3D chassis paired with selectable, crawlable semantic HTML inside the CRT Screen.",
      "Click-only spring Chassis Recoil, 2-step Safety Cover + rotating red Alert Beacon, Thermal Printer CV Receipt, and pixel rocket Boot Sequence.",
      "Full SEO coverage with per-route metadata, dynamic Open Graph cards, sitemap.xml, and Schema.org JSON-LD.",
    ],
    stack: ["Next.js 16", "React 19", "Three.js", "R3F", "GLSL", "Motion", "Tailwind v4"],
    metrics: [
      { label: "Architecture", value: "SSG + WebGL2 + R3F" },
      { label: "Accessibility", value: "Full Keyboard & ARIA" },
      { label: "Backend", value: "Zero (100% Static)" },
    ],
    liveUrl: "https://default.co",
    repoUrl: "https://github.com/default64bit/default-co",
  },
  {
    slug: "pulse-cli-workbench",
    title: "Pulse CLI Workbench",
    tagline: "Browser-native telemetry inspector with bash pipelines and instant replays.",
    year: "2025",
    status: "SHIPPED",
    role: "Lead Frontend Architect",
    summary:
      "A keyboard-centric observability TUI for inspecting distributed traces, streaming logs, and latency histograms without leaving the prompt.",
    highlights: [
      "Deterministic command parser with fuzzy Tab autocomplete and shareable deep-linkable query URLs.",
      "Virtualized 100k-line scrollback buffer maintaining consistent 60fps interaction on mid-tier laptops.",
      "Built-in phosphor theme engine and zero-dependency ANSI layout primitives.",
    ],
    stack: ["TypeScript", "React", "Web Workers", "Canvas 2D", "Vitest"],
    metrics: [
      { label: "Frame Budget", value: "16.6ms @ 100k rows" },
      { label: "Bundle Core", value: "42 KB gzip" },
      { label: "Adoption", value: "18k+ engineers" },
    ],
    liveUrl: "https://default.co/portfolios/pulse-cli-workbench",
    repoUrl: "https://github.com/default64bit",
  },
  {
    slug: "tactile-ui-kit",
    title: "Tactile Hardware UI Kit",
    tagline: "Procedural shader & micro-interaction primitives inspired by Teenage Engineering.",
    year: "2025",
    status: "SHIPPED",
    role: "Design Engineer",
    summary:
      "An open collection of physical-feeling dials, rocker switches, LED dot-matrix canvases, and damped spring controllers for modern web apps.",
    highlights: [
      "Zero external 3D asset payloads — every micro-grain bump map and LED matrix is procedurally synthesized.",
      "First-class prefers-reduced-motion degradation to crisp instant transitions.",
      "Clean lifecycle event hooks designed for optional Web Audio foley integration.",
    ],
    stack: ["TypeScript", "Three.js", "GLSL", "Motion", "Tailwind CSS"],
    metrics: [
      { label: "Asset Weight", value: "0 KB textures" },
      { label: "Primitives", value: "14 hardware modules" },
      { label: "License", value: "MIT" },
    ],
    liveUrl: "https://default.co/portfolios/tactile-ui-kit",
    repoUrl: "https://github.com/default64bit",
  },
  {
    slug: "edge-static-forge",
    title: "Edge Static Forge",
    tagline: "Zero-config static publishing compiler for high-craft developer docs & portfolios.",
    year: "2024",
    status: "ARCHIVED",
    role: "Author",
    summary:
      "A fast TypeScript content pipeline that validates frontmatter schemas, synthesizes Open Graph images, and audits SEO metadata at build time.",
    highlights: [
      "Caught broken slugs, duplicate canonical URLs, and missing social cards before deployment.",
      "Generated deterministic sitemaps and structured JSON-LD graphs directly from typed modules.",
    ],
    stack: ["TypeScript", "Node.js", "Next.js", "Satori", "Vitest"],
    metrics: [
      { label: "Build Audit", value: "< 120ms" },
      { label: "SEO Score", value: "100 / 100" },
      { label: "Status", value: "Merged into core tooling" },
    ],
    repoUrl: "https://github.com/default64bit",
  },
];

export const CONTACT: ContactData = {
  email: "kasra@default.co",
  githubUrl: "https://github.com/default64bit",
  githubHandle: "github.com/default64bit",
  linkedinUrl: "https://linkedin.com/in/default64bit",
  linkedinHandle: "linkedin.com/in/default64bit",
  timezone: "UTC+03:30 (Remote Worldwide)",
  availability: "Available for senior product engineering & select advisory",
  responseWindow: "< 24 hours",
};

export function getPortfolioBySlug(slug: string): PortfolioItem | undefined {
  return PORTFOLIOS.find((item) => item.slug === slug);
}

export const TERMINAL_FILES: Record<string, string> = {
  "readme.md": `# /Default — Kasra Keshvardoost\n\nWelcome to the interactive hardware Console.\nRun \`help\` to inspect all available commands, or use ↑/↓ + Enter.`,
  "bio.txt": `${PROFILE.fullName} (${PROFILE.brand}) — ${PROFILE.role}\n${PROFILE.bio.join("\n")}`,
  "skills.json": JSON.stringify(
    PROFILE.skills.map((s) => ({ skill: s.label, level: `${s.level}/10`, years: s.years })),
    null,
    2,
  ),
  "contact.txt": `Email: ${CONTACT.email}\nGitHub: ${CONTACT.githubUrl}\nLinkedIn: ${CONTACT.linkedinUrl}\nTimezone: ${CONTACT.timezone}`,
};
