"use client";

import { useState } from "react";
import {
  CONTACT,
  PORTFOLIOS,
  PROFILE,
  TERMINAL_FILES,
  WORK_HISTORY,
  getPortfolioBySlug,
} from "@/content/site";
import { MENU_ITEMS, type TerminalEntry } from "@/lib/console/types";
import { useConsoleContext } from "./ConsoleContext";

const ASCII_EMBLEM = `      -#####=
     -#######-
  +###=  -######:
  ####* -#####%-.......
  ####*######:=#############-
  ####* =%#-  =#############-
 :*%= #####     ...:*#:.....
=####%==+++-       +####*.
 :*####%=           =%####+.
   .*####%=           =%####+.
     .*####*.        .####-=%####*.`;

const MONOGRAM_ASCII = ` ╔═══════════╗
 ║  /Default ║
 ║  64-BIT   ║
 ║  CONSOLE  ║
 ╚═══════════╝`;

function renderSkillBar(level: number): string {
  const filled = "█".repeat(Math.max(0, Math.min(10, level)));
  const empty = "░".repeat(Math.max(0, 10 - Math.min(10, level)));
  return `${filled}${empty}`;
}

export function CommandPromptLine({ command }: { command: string }) {
  return (
    <div className="mb-2 flex items-center gap-1.5 text-[0.82em] opacity-75">
      <span className="text-[var(--crt-accent)]">root@default.co:~$</span>
      <span className="text-[var(--crt-heading)]">{command}</span>
    </div>
  );
}

export function LandingMenuView({
  selectedIndex,
  isPrimaryHeading = false,
  onSelectCommand,
}: {
  selectedIndex: number;
  isPrimaryHeading?: boolean;
  onSelectCommand?: (cmd: string) => void;
}) {
  const Heading = isPrimaryHeading ? "h1" : "h2";

  return (
    <section
      aria-label="Default Console Home Menu"
      className="space-y-3 border border-[var(--crt-border)] bg-[var(--crt-surface)] p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--crt-border)] pb-2 text-[0.78em] opacity-80">
        <span>SESSION // TTY0 · default.co</span>
        <span className="text-[var(--crt-accent)]">ONLINE · READY</span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <pre
          aria-hidden="true"
          className="overflow-x-auto text-[0.65em] leading-[1.15] text-[var(--crt-accent)] opacity-90 select-none"
        >
          {ASCII_EMBLEM}
        </pre>

        <div className="flex flex-col justify-between space-y-2.5">
          <div>
            <Heading className="font-mono text-[1.25em] font-bold tracking-tight text-[var(--crt-heading)]">
              {PROFILE.brand}
            </Heading>
            <p className="text-[0.88em] text-[var(--crt-fg)]">{PROFILE.fullName}</p>
            <p className="text-[0.78em] opacity-75">{PROFILE.tagline}</p>
          </div>

          <div className="border-t border-dashed border-[var(--crt-border)] pt-2">
            <p className="mb-1.5 text-[0.74em] uppercase tracking-wider opacity-65">
              Quick Commands (↑/↓ + Enter or Click)
            </p>
            <ul className="space-y-0.5" role="list">
              {MENU_ITEMS.map((item, idx) => {
                const selected = idx === selectedIndex;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-current={selected ? "true" : undefined}
                      onClick={() => onSelectCommand?.(item.command)}
                      className={`flex w-full items-center justify-between gap-2 px-1.5 py-0.5 text-left transition-colors ${
                        selected
                          ? "bg-[var(--crt-accent-soft)] text-[var(--crt-accent)] font-semibold"
                          : "text-[var(--crt-fg)] hover:bg-white/5"
                      }`}
                    >
                      <span>
                        <span className="mr-1.5 inline-block w-3">
                          {selected ? ">" : " "}
                        </span>
                        {item.label}
                      </span>
                      <span className="hidden text-[0.75em] opacity-60 sm:inline">
                        {item.hint}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

export function AboutView({ isPrimaryHeading = false }: { isPrimaryHeading?: boolean }) {
  const Heading = isPrimaryHeading ? "h1" : "h2";

  return (
    <section aria-label="About Kasra Keshvardoost" className="space-y-3">
      <div className="border-y border-dashed border-[var(--crt-border)] py-1.5">
        <Heading className="text-[1.05em] font-bold text-[var(--crt-accent)]">
          # neofetch --profile {PROFILE.handle}
        </Heading>
        <p className="text-[0.8em] opacity-75">
          {PROFILE.fullName} ({PROFILE.brand}) — {PROFILE.role}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[auto_1fr]">
        <pre
          aria-hidden="true"
          className="text-[0.78em] leading-snug text-[var(--crt-accent)]"
        >
          {MONOGRAM_ASCII}
        </pre>

        <dl className="space-y-1 text-[0.84em]">
          {PROFILE.specs.map((spec) => (
            <div key={spec.key} className="flex flex-wrap gap-x-2">
              <dt className="min-w-[5.5rem] font-semibold text-[var(--crt-accent)]">
                {spec.key}:
              </dt>
              <dd className="text-[var(--crt-fg)]">{spec.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="space-y-1.5 text-[0.88em] leading-relaxed">
        {PROFILE.bio.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>

      <div
        aria-hidden="true"
        className="overflow-hidden text-[0.76em] whitespace-nowrap opacity-60 select-none"
      >
        # -----------------(ﾉ ° Д°)ﾉ----------------- ¯\_(ツ)_/¯
      </div>

      <div className="space-y-1">
        <p className="text-[0.78em] font-semibold uppercase tracking-wider text-[var(--crt-accent)]">
          ::Skill-Matrix --experience
        </p>
        <ul className="space-y-1 text-[0.82em]">
          {PROFILE.skills.map((skill) => (
            <li key={skill.label} className="flex items-center justify-between gap-2">
              <span className="min-w-[9.5rem] text-[var(--crt-fg)]">{skill.label}</span>
              <span className="font-mono text-[var(--crt-accent)]" aria-hidden="true">
                {renderSkillBar(skill.level)}
              </span>
              <span className="min-w-[2.5rem] text-right opacity-75">{skill.years}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function WorkHistoryView({
  isPrimaryHeading = false,
}: {
  isPrimaryHeading?: boolean;
}) {
  const Heading = isPrimaryHeading ? "h1" : "h2";

  return (
    <section aria-label="Work History" className="space-y-3">
      <div className="border-b border-dashed border-[var(--crt-border)] pb-1.5">
        <Heading className="text-[1.05em] font-bold text-[var(--crt-accent)]">
          $ git log --graph --decorate --career
        </Heading>
      </div>

      <ol className="space-y-4">
        {WORK_HISTORY.map((entry, idx) => (
          <li key={entry.id} className="relative pl-5">
            <span
              aria-hidden="true"
              className="absolute top-1 left-0 font-bold text-[var(--crt-accent)]"
            >
              *
            </span>
            {idx < WORK_HISTORY.length - 1 ? (
              <span
                aria-hidden="true"
                className="absolute top-5 bottom-[-1rem] left-[3px] w-px bg-[var(--crt-border)]"
              />
            ) : null}

            <div className="flex flex-wrap items-center gap-2 text-[0.8em]">
              <span className="font-mono text-[var(--crt-amber)]">{entry.commitHash}</span>
              <span className="bg-[var(--crt-accent)] px-1.5 py-0.5 text-[0.78em] font-bold text-[#090b0c]">
                {entry.period}
              </span>
              <span className="opacity-70">({entry.branch})</span>
            </div>

            <div className="mt-1">
              <p className="font-semibold text-[var(--crt-heading)]">
                {entry.role}{" "}
                <span className="font-normal opacity-80">
                  @ {entry.company} · {entry.location}
                </span>
              </p>
              <p className="mt-0.5 text-[0.84em] opacity-85">{entry.summary}</p>
            </div>

            <ul className="mt-1.5 space-y-1 text-[0.82em] opacity-90">
              {entry.highlights.map((bullet) => (
                <li key={bullet} className="flex gap-1.5">
                  <span className="text-[var(--crt-accent)]" aria-hidden="true">
                    ✓
                  </span>
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>

            <div className="mt-1.5 flex flex-wrap gap-1.5 text-[0.74em]">
              {entry.stack.map((tech) => (
                <span
                  key={tech}
                  className="border border-[var(--crt-border)] px-1.5 py-0.5 opacity-80"
                >
                  {tech}
                </span>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function PortfoliosListView({
  selectedSlugIndex = 0,
  isPrimaryHeading = false,
  onInspectSlug,
}: {
  selectedSlugIndex?: number;
  isPrimaryHeading?: boolean;
  onInspectSlug?: (slug: string) => void;
}) {
  const Heading = isPrimaryHeading ? "h1" : "h2";

  return (
    <section aria-label="Portfolios Explorer" className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[var(--crt-border)] pb-1.5">
        <Heading className="text-[1.05em] font-bold text-[var(--crt-accent)]">
          [PORTFOLIOS] Interactive Project Index
        </Heading>
        <span className="text-[0.76em] opacity-70">
          Run `portfolios &lt;slug&gt;` or click to inspect
        </span>
      </div>

      <ul className="space-y-2" role="list">
        {PORTFOLIOS.map((project, idx) => {
          const active = idx === selectedSlugIndex;
          return (
            <li key={project.slug}>
              <button
                type="button"
                aria-current={active ? "true" : undefined}
                onClick={() => onInspectSlug?.(project.slug)}
                className={`block w-full border p-2.5 text-left transition-colors ${
                  active
                    ? "border-[var(--crt-accent)] bg-[var(--crt-accent-soft)]"
                    : "border-[var(--crt-border)] bg-[var(--crt-surface)] hover:border-[var(--crt-accent)]/60"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--crt-heading)]">
                    <span className="mr-1.5 text-[var(--crt-accent)]">
                      {active ? ">" : " "}
                    </span>
                    {project.title}
                  </span>
                  <span className="flex items-center gap-2 text-[0.74em]">
                    <span className="opacity-70">{project.year}</span>
                    <span className="border border-[var(--crt-accent)]/60 px-1.5 py-0.2 text-[var(--crt-accent)]">
                      {project.status}
                    </span>
                  </span>
                </div>
                <p className="mt-1 text-[0.82em] opacity-85">{project.tagline}</p>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[0.74em] opacity-70">
                  <span>slug: {project.slug}</span>
                  <span>{project.stack.slice(0, 4).join(" · ")}</span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function PortfolioDetailView({
  slug,
  isPrimaryHeading = false,
  onBackToList,
}: {
  slug: string;
  isPrimaryHeading?: boolean;
  onBackToList?: () => void;
}) {
  const project = getPortfolioBySlug(slug);
  const Heading = isPrimaryHeading ? "h1" : "h2";

  if (!project) {
    return (
      <p className="text-[var(--crt-error)]">
        portfolios: project &ldquo;{slug}&rdquo; not found.
      </p>
    );
  }

  return (
    <section
      aria-label={`Project inspection: ${project.title}`}
      className="space-y-3 border border-[var(--crt-border)] bg-[var(--crt-surface)] p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--crt-border)] pb-2">
        <div>
          <span className="inline-block bg-[var(--crt-heading)] px-1.5 py-0.5 text-[0.74em] font-bold text-[#090b0c]">
            Project info
          </span>
          <Heading className="mt-1 text-[1.15em] font-bold text-[var(--crt-heading)]">
            {project.title}
          </Heading>
          <p className="text-[0.82em] opacity-80">{project.tagline}</p>
        </div>
        {onBackToList ? (
          <button
            type="button"
            onClick={onBackToList}
            className="border border-[var(--crt-border)] px-2 py-1 text-[0.76em] hover:border-[var(--crt-accent)] hover:text-[var(--crt-accent)]"
          >
            ← portfolios
          </button>
        ) : null}
      </div>

      <dl className="grid grid-cols-1 gap-1.5 text-[0.82em] sm:grid-cols-2">
        <div className="flex gap-2">
          <dt className="min-w-[5rem] opacity-65">Slug</dt>
          <dd className="text-[var(--crt-accent)]">{project.slug}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="min-w-[5rem] opacity-65">State</dt>
          <dd className="text-[var(--crt-accent)]">{project.status}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="min-w-[5rem] opacity-65">Role</dt>
          <dd>{project.role}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="min-w-[5rem] opacity-65">Year</dt>
          <dd>{project.year}</dd>
        </div>
        {project.metrics.map((metric) => (
          <div key={metric.label} className="flex gap-2">
            <dt className="min-w-[5rem] opacity-65">{metric.label}</dt>
            <dd>{metric.value}</dd>
          </div>
        ))}
      </dl>

      <p className="text-[0.86em] leading-relaxed">{project.summary}</p>

      <ul className="space-y-1 text-[0.82em]">
        {project.highlights.map((item) => (
          <li key={item} className="flex gap-1.5">
            <span className="text-[var(--crt-accent)]" aria-hidden="true">
              ✓
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-1.5 text-[0.74em]">
        {project.stack.map((tech) => (
          <span
            key={tech}
            className="border border-[var(--crt-border)] px-1.5 py-0.5 text-[var(--crt-accent)]"
          >
            {tech}
          </span>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 border-t border-dashed border-[var(--crt-border)] pt-2 text-[0.82em]">
        {project.liveUrl ? (
          <a
            href={project.liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[var(--crt-accent)] underline-offset-4 hover:text-[var(--crt-accent)]"
          >
            ↗ Live Preview
          </a>
        ) : null}
        {project.repoUrl ? (
          <a
            href={project.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[var(--crt-accent)] underline-offset-4 hover:text-[var(--crt-accent)]"
          >
            ↗ Source Repository
          </a>
        ) : null}
      </div>
    </section>
  );
}

export function ContactView({ isPrimaryHeading = false }: { isPrimaryHeading?: boolean }) {
  const [copied, setCopied] = useState(false);
  const Heading = isPrimaryHeading ? "h1" : "h2";

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard?.writeText(CONTACT.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      aria-label="Contact Information"
      className="space-y-3 border border-[var(--crt-border)] bg-[var(--crt-surface)] p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--crt-border)] pb-2">
        <Heading className="text-[1.05em] font-bold text-[var(--crt-accent)]">
          [CONTACT] Direct Channels
        </Heading>
        <span className="text-[0.75em] text-[var(--crt-accent)]">
          ● {PROFILE.availability}
        </span>
      </div>

      <dl className="space-y-2 text-[0.86em]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <dt className="min-w-[6rem] opacity-70">Email</dt>
            <dd>
              <a
                href={`mailto:${CONTACT.email}`}
                className="font-semibold text-[var(--crt-heading)] underline decoration-[var(--crt-accent)] underline-offset-4"
              >
                {CONTACT.email}
              </a>
            </dd>
          </div>
          <button
            type="button"
            onClick={handleCopyEmail}
            aria-label="Copy email address"
            className="border border-[var(--crt-accent)]/70 px-2 py-0.5 text-[0.78em] text-[var(--crt-accent)] hover:bg-[var(--crt-accent-soft)]"
          >
            {copied ? "✓ Copied!" : "Copy email"}
          </button>
        </div>

        <div className="flex gap-2">
          <dt className="min-w-[6rem] opacity-70">GitHub</dt>
          <dd>
            <a
              href={CONTACT.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-[var(--crt-border)] underline-offset-4 hover:text-[var(--crt-accent)]"
            >
              {CONTACT.githubHandle}
            </a>
          </dd>
        </div>

        <div className="flex gap-2">
          <dt className="min-w-[6rem] opacity-70">LinkedIn</dt>
          <dd>
            <a
              href={CONTACT.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-[var(--crt-border)] underline-offset-4 hover:text-[var(--crt-accent)]"
            >
              {CONTACT.linkedinHandle}
            </a>
          </dd>
        </div>

        <div className="flex gap-2">
          <dt className="min-w-[6rem] opacity-70">Timezone</dt>
          <dd>{CONTACT.timezone}</dd>
        </div>

        <div className="flex gap-2">
          <dt className="min-w-[6rem] opacity-70">Status</dt>
          <dd>
            {CONTACT.availability} ({CONTACT.responseWindow})
          </dd>
        </div>
      </dl>
    </section>
  );
}

export function HelpView() {
  return (
    <section
      aria-label="Command Reference"
      className="space-y-3 border border-[var(--crt-border)] bg-[var(--crt-surface)] p-3 text-[0.84em]"
    >
      <div className="border-b border-[var(--crt-border)] pb-1.5">
        <h2 className="font-bold text-[var(--crt-accent)]">
          DEFAULT(1) — Console Manual Page
        </h2>
      </div>

      <div>
        <p className="font-semibold text-[var(--crt-heading)]">CORE COMMANDS</p>
        <ul className="mt-1 space-y-0.5 opacity-90">
          <li>
            <code className="text-[var(--crt-accent)]">menu</code> — Show the landing ASCII
            emblem &amp; command menu
          </li>
          <li>
            <code className="text-[var(--crt-accent)]">about</code> — System specs, bio &amp;
            skill bars
          </li>
          <li>
            <code className="text-[var(--crt-accent)]">work-history</code> (alias:{" "}
            <code>work</code>) — Career git-log timeline
          </li>
          <li>
            <code className="text-[var(--crt-accent)]">portfolios</code> — Interactive
            project explorer
          </li>
          <li>
            <code className="text-[var(--crt-accent)]">portfolios &lt;slug&gt;</code> —
            Inspect a single project
          </li>
          <li>
            <code className="text-[var(--crt-accent)]">contact</code> — Direct email &amp;
            social channels
          </li>
          <li>
            <code className="text-[var(--crt-accent)]">cv</code> (alias: <code>download</code>
            ) — Print &amp; download PDF CV via Thermal Printer
          </li>
          <li>
            <code className="text-[var(--crt-accent)]">clear</code> — Reset Terminal History
            back to /
          </li>
        </ul>
      </div>

      <div>
        <p className="font-semibold text-[var(--crt-heading)]">
          EASTER EGGS &amp; THEMES
        </p>
        <p className="mt-0.5 opacity-85">
          Try <code>whoami</code>, <code>ls</code>, <code>cat readme.md</code>,{" "}
          <code>neofetch</code>, <code>sudo</code>, <code>reboot</code>, or{" "}
          <code>theme default | green | amber</code>.
        </p>
      </div>

      <div>
        <p className="font-semibold text-[var(--crt-heading)]">SHORTCUTS</p>
        <p className="mt-0.5 opacity-85">
          <code>Tab</code> autocomplete · <code>↑/↓</code> menu or command history ·{" "}
          <code>PageUp/PageDown</code> scroll · <code>Esc</code> cancel / refocus menu ·{" "}
          <code>Ctrl+L</code> clear.
        </p>
      </div>
    </section>
  );
}

export function TerminalEntryOutput({ entry }: { entry: TerminalEntry }) {
  const { selectedMenuIndex, selectedPortfolioIndex, executeCommand } =
    useConsoleContext();

  switch (entry.kind) {
    case "menu":
      return (
        <LandingMenuView
          selectedIndex={selectedMenuIndex}
          onSelectCommand={executeCommand}
        />
      );
    case "about":
      return <AboutView />;
    case "work-history":
      return <WorkHistoryView />;
    case "portfolios":
      return (
        <PortfoliosListView
          selectedSlugIndex={selectedPortfolioIndex}
          onInspectSlug={(slug) => executeCommand(`portfolios ${slug}`)}
        />
      );
    case "portfolio-detail":
      return (
        <PortfolioDetailView
          slug={entry.slug}
          onBackToList={() => executeCommand("portfolios")}
        />
      );
    case "contact":
      return <ContactView />;
    case "help":
      return <HelpView />;
    case "whoami":
      return (
        <p className="text-[0.88em]">
          <span className="font-semibold text-[var(--crt-accent)]">
            {PROFILE.handle}
          </span>{" "}
          — {PROFILE.fullName} ({PROFILE.brand}), {PROFILE.role}.
        </p>
      );
    case "ls":
      return (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[0.86em] text-[var(--crt-accent)]">
          {Object.keys(TERMINAL_FILES).map((file) => (
            <span key={file}>{file}</span>
          ))}
          <span className="opacity-70">cv/</span>
          <span className="opacity-70">portfolios/</span>
        </div>
      );
    case "cat":
      return (
        <pre className="overflow-x-auto whitespace-pre-wrap border-l-2 border-[var(--crt-border)] pl-2.5 text-[0.84em] leading-relaxed">
          {TERMINAL_FILES[entry.fileName] ?? ""}
        </pre>
      );
    case "neofetch":
      return <AboutView />;
    case "sudo":
      return (
        <p className="text-[0.86em] text-[var(--crt-amber)]">{entry.message}</p>
      );
    case "theme":
      return (
        <p className="text-[0.86em] text-[var(--crt-accent)]">{entry.message}</p>
      );
    case "cv":
      return (
        <p className="text-[0.86em] text-[var(--crt-accent)]">
          Thermal Printer engaged — printing CV Receipt and downloading{" "}
          <code>{PROFILE.cvFileName}</code>...
        </p>
      );
    case "error":
      return (
        <p className="text-[0.86em] text-[var(--crt-error)]">{entry.message}</p>
      );
  }
}
