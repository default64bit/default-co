"use client";

import { useState, type ReactNode } from "react";
import {
  CONTACT,
  PORTFOLIOS,
  PROFILE,
  TERMINAL_FILES,
  WORK_HISTORY,
  getPortfolioBySlug,
  type PortfolioItem,
} from "@/content/site";
import { MENU_ITEMS, type TerminalEntry } from "@/lib/console/types";
import { useConsoleContext } from "./ConsoleContext";
import {
  BriefcaseIcon,
  ClockIcon,
  CodeBranchIcon,
  CopyIcon,
  ExternalLinkIcon,
  GlobeIcon,
  MailIcon,
  SpecIcon,
} from "./ConsoleIcons";

function SectionLabel({
  title,
  count,
  right,
}: {
  title: string;
  count?: number | string;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[var(--crt-border)] pb-2.5">
      <div className="flex items-center gap-2 font-mono text-[0.78em] tracking-[0.12em] text-[var(--crt-muted)] uppercase">
        <span className="text-[var(--crt-heading)]">{title}</span>
        {count !== undefined ? <span className="opacity-55">/ {count}</span> : null}
      </div>
      {right ? <div className="shrink-0">{right}</div> : null}
    </div>
  );
}

function StatusPill({ status }: { status: PortfolioItem["status"] }) {
  const tone =
    status === "ACTIVE"
      ? "text-[var(--crt-accent)]"
      : status === "SHIPPED"
        ? "text-[var(--crt-heading)] opacity-85"
        : "text-[var(--crt-muted)]";

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[0.76em] tracking-[0.08em] uppercase ${tone}`}
    >
      <span
        aria-hidden="true"
        className={`inline-block size-1.5 rounded-full ${
          status === "ACTIVE"
            ? "bg-[var(--crt-accent)] shadow-[0_0_6px_var(--crt-accent-glow)]"
            : status === "SHIPPED"
              ? "bg-[var(--crt-heading)] opacity-75"
              : "bg-[var(--crt-muted)] opacity-55"
        }`}
      />
      {status}
    </span>
  );
}

function MenuPixelIcon({ id }: { id: string }) {
  switch (id) {
    case "portfolios":
      return (
        <svg viewBox="0 0 16 16" className="size-[1.05em]" fill="currentColor" aria-hidden="true">
          <rect x="2" y="2" width="5" height="5" rx="0.8" />
          <rect x="9" y="2" width="5" height="5" rx="0.8" opacity="0.55" />
          <rect x="2" y="9" width="5" height="5" rx="0.8" opacity="0.55" />
          <rect x="9" y="9" width="5" height="5" rx="0.8" />
        </svg>
      );
    case "work-history":
      return (
        <svg viewBox="0 0 16 16" className="size-[1.05em]" fill="currentColor" aria-hidden="true">
          <rect x="2" y="10" width="2.6" height="4" rx="0.5" opacity="0.5" />
          <rect x="6.7" y="6" width="2.6" height="8" rx="0.5" opacity="0.78" />
          <rect x="11.4" y="2" width="2.6" height="12" rx="0.5" />
        </svg>
      );
    case "about":
      return (
        <svg viewBox="0 0 16 16" className="size-[1.05em]" fill="currentColor" aria-hidden="true">
          <rect x="6" y="2" width="4" height="4" rx="0.8" />
          <rect x="3" y="8" width="10" height="6" rx="1" opacity="0.75" />
        </svg>
      );
    case "contact":
      return (
        <svg viewBox="0 0 16 16" className="size-[1.05em]" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <rect x="2" y="3.5" width="12" height="9" rx="1.2" />
          <path d="M2.5 4.5 8 8.5l5.5-4" />
        </svg>
      );
    case "clear":
      return (
        <svg viewBox="0 0 16 16" className="size-[1.05em]" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="square" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 16 16" className="size-[1.05em]" fill="currentColor" aria-hidden="true">
          <rect x="3" y="3" width="10" height="2" rx="0.5" />
          <rect x="3" y="7" width="7" height="2" rx="0.5" opacity="0.75" />
          <rect x="3" y="11" width="4" height="2" rx="0.5" opacity="0.5" />
        </svg>
      );
  }
}

function DotMatrixBar({ level }: { level: number }) {
  const filled = Math.max(0, Math.min(10, level));
  return (
    <span aria-hidden="true" className="inline-flex items-center gap-[3.5px]">
      {Array.from({ length: 10 }, (_, idx) => {
        const active = idx < filled;
        return (
          <span
            key={idx}
            className={`block h-[7px] w-[4px] rounded-[1px] ${
              active
                ? "bg-[var(--crt-accent)] shadow-[0_0_5px_var(--crt-accent-glow)]"
                : "bg-white/10"
            }`}
          />
        );
      })}
    </span>
  );
}

export function CommandPromptLine({ command }: { command: string }) {
  return (
    <div className="mb-5 flex items-center gap-3 font-mono text-[0.78em] text-[var(--crt-muted)]">
      <span className="inline-flex items-center gap-1.5">
        <span className="text-[var(--crt-accent)]" aria-hidden="true">
          ❯
        </span>
        <span className="text-[var(--crt-heading)]">{command}</span>
      </span>
      <span className="h-px flex-1 bg-[var(--crt-border)]" aria-hidden="true" />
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
  return (
    <section aria-label="Default Console Home Menu" className="landing-menu space-y-7 pt-1">
      {isPrimaryHeading && <h1 className="sr-only">{PROFILE.brand}</h1>}
      <p className="sr-only">Quick Commands (↑/↓ + Enter or Click)</p>

      {/* Open, spacious editorial intro */}
      <div className="landing-intro space-y-2.5">
        <div className="flex items-center gap-2 font-mono text-[0.78em] text-[var(--crt-muted)]">
          <span className="crt-live-dot" aria-hidden="true" />
          <span className="text-[var(--crt-accent)]">Online</span>
          <span aria-hidden="true" className="opacity-40">
            ·
          </span>
          <span>{PROFILE.timezone}</span>
        </div>

        <p className="text-[1.42em] leading-tight font-semibold tracking-tight text-[var(--crt-heading)]">
          {PROFILE.fullName}
        </p>

        <p className="max-w-[50ch] text-[0.94em] leading-relaxed text-[var(--crt-muted)]">
          {PROFILE.tagline}
        </p>
      </div>

      {/* Breathable 2-column command grid */}
      <div className="space-y-3.5">
        <p className="font-mono text-[0.74em] tracking-[0.14em] text-[var(--crt-muted)] uppercase">
          Explore
        </p>

        <ul role="list" className="landing-menu-grid" data-picker="menu">
          {MENU_ITEMS.map((item, index) => {
            const active = index === selectedIndex;
            return (
              <li key={item.id} className="landing-menu-card">
                <div className="flex min-w-0 items-center gap-3.5">
                  <span
                    className={`shrink-0 transition-colors ${
                      active ? "text-[var(--crt-accent)]" : "text-[var(--crt-muted)]"
                    }`}
                  >
                    <MenuPixelIcon id={item.id} />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <button
                      type="button"
                      aria-current={active ? "true" : undefined}
                      title={item.hint}
                      onClick={() => onSelectCommand?.(item.command)}
                    >
                      {item.label}
                    </button>
                    <p className="truncate text-[0.82em] text-[var(--crt-muted)]">
                      {item.hint}
                    </p>
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={`shrink-0 font-mono text-[0.82em] transition-opacity ${
                    active ? "text-[var(--crt-accent)] opacity-100" : "text-[var(--crt-muted)] opacity-40"
                  }`}
                >
                  →
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function AboutView({ isPrimaryHeading = false }: { isPrimaryHeading?: boolean }) {
  const Heading = isPrimaryHeading ? "h1" : "h2";

  return (
    <section aria-label="About Kasra Keshvardoost" className="space-y-8">
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Heading className="text-[1.35em] font-semibold tracking-tight text-[var(--crt-heading)]">
            {PROFILE.fullName}
          </Heading>
          <span className="font-mono text-[0.82em] text-[var(--crt-accent)]">
            @{PROFILE.handle}
          </span>
        </div>

        <div className="max-w-[58ch] space-y-3 text-[0.94em] leading-[1.7] text-[var(--crt-fg)]">
          {PROFILE.bio.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <SectionLabel title="System Specs" />
        <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
          {PROFILE.specs.map((spec) => (
            <div key={spec.key} className="space-y-1">
              <dt className="flex items-center gap-1.5 font-mono text-[0.74em] tracking-[0.1em] text-[var(--crt-muted)] uppercase">
                <span className="text-[var(--crt-accent)] opacity-80">
                  <SpecIcon specKey={spec.key} />
                </span>
                <span>{spec.key}</span>
              </dt>
              <dd className="text-[0.88em] text-[var(--crt-heading)]">{spec.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="space-y-4">
        <SectionLabel title="Skills" />
        <ul className="divide-y divide-[var(--crt-border)]">
          {PROFILE.skills.map((skill) => (
            <li
              key={skill.label}
              className="skill-bar flex items-center justify-between gap-4 py-2.5 text-[0.88em]"
            >
              <span className="text-[var(--crt-heading)]">{skill.label}</span>
              <div className="flex items-center gap-4">
                <DotMatrixBar level={skill.level} />
                <span className="min-w-[2.4rem] text-right font-mono text-[0.84em] text-[var(--crt-accent)]">
                  {skill.years}
                </span>
              </div>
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
    <section aria-label="Work History" className="space-y-7">
      <div className="flex items-center justify-between gap-4 border-b border-[var(--crt-border)] pb-2.5">
        <Heading className="font-mono text-[0.78em] tracking-[0.12em] text-[var(--crt-heading)] uppercase">
          Career Timeline
        </Heading>
        <span className="font-mono text-[0.76em] text-[var(--crt-muted)]">
          {WORK_HISTORY.length} roles
        </span>
      </div>

      <ol className="space-y-8">
        {WORK_HISTORY.map((entry, idx) => (
          <li key={entry.id} className="relative pl-6">
            <span
              aria-hidden="true"
              className={`absolute top-2 left-0 size-2 rounded-full ${
                idx === 0
                  ? "bg-[var(--crt-accent)] shadow-[0_0_8px_var(--crt-accent-glow)]"
                  : "border border-[var(--crt-border-strong)] bg-[var(--crt-bg)]"
              }`}
            />
            {idx < WORK_HISTORY.length - 1 ? (
              <span
                aria-hidden="true"
                className="absolute top-5 bottom-[-1.75rem] left-[3.5px] w-px bg-[var(--crt-border)]"
              />
            ) : null}

            <div className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <div>
                  <p className="text-[1.06em] font-semibold text-[var(--crt-heading)]">
                    {entry.role}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[0.84em] text-[var(--crt-muted)]">
                    <BriefcaseIcon className="text-[var(--crt-accent)] opacity-75" />
                    <span>
                      {entry.company} · {entry.location}
                    </span>
                  </p>
                </div>
                <span className="font-mono text-[0.78em] tracking-wider text-[var(--crt-accent)]">
                  {entry.period}
                </span>
              </div>

              <p className="max-w-[58ch] text-[0.9em] leading-[1.68] text-[var(--crt-fg)]">
                {entry.summary}
              </p>

              <ul className="max-w-[58ch] space-y-2 text-[0.86em] leading-[1.65] text-[var(--crt-muted)]">
                {entry.highlights.slice(0, 2).map((bullet) => (
                  <li key={bullet} className="flex gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-[0.62em] inline-block size-1 shrink-0 rounded-full bg-[var(--crt-accent)] opacity-75"
                    />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>

              <p className="pt-0.5 font-mono text-[0.76em] text-[var(--crt-muted)] opacity-80">
                {entry.stack.join(" · ")}
              </p>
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
    <section aria-label="Portfolios Explorer" className="space-y-6">
      <div className="flex items-center justify-between gap-4 border-b border-[var(--crt-border)] pb-2.5">
        <Heading className="font-mono text-[0.78em] tracking-[0.12em] text-[var(--crt-heading)] uppercase">
          Selected Work
        </Heading>
        <span className="font-mono text-[0.76em] text-[var(--crt-muted)]">
          {PORTFOLIOS.length} projects
        </span>
      </div>

      <ul className="space-y-3.5" role="list" data-picker="portfolios">
        {PORTFOLIOS.map((project, idx) => {
          const active = idx === selectedSlugIndex;
          return (
            <li key={project.slug}>
              <button
                type="button"
                aria-current={active ? "true" : undefined}
                onClick={() => onInspectSlug?.(project.slug)}
                className={`block w-full cursor-pointer rounded-[0.72em] border p-4 text-left transition-all ${
                  active
                    ? "border-[var(--crt-accent-border)] bg-[linear-gradient(135deg,var(--crt-accent-soft),rgba(255,255,255,0.015))]"
                    : "border-[var(--crt-border)] bg-white/[0.015] hover:border-[var(--crt-border-strong)] hover:bg-white/[0.03]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[1.02em] font-semibold text-[var(--crt-heading)]">
                    {project.title}
                  </span>
                  <div className="flex items-center gap-3">
                    <StatusPill status={project.status} />
                    <span className="font-mono text-[0.8em] text-[var(--crt-muted)]">
                      {project.year}
                    </span>
                  </div>
                </div>

                <p className="mt-2 max-w-[56ch] text-[0.88em] leading-relaxed text-[var(--crt-muted)]">
                  {project.tagline}
                </p>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 font-mono text-[0.76em]">
                  <span className="text-[var(--crt-muted)] opacity-80">
                    {project.stack.slice(0, 4).join(" · ")}
                  </span>
                  <span className="text-[var(--crt-accent)]">Inspect →</span>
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
      <div className="crt-card border-[var(--crt-error)]/40 p-4 text-[0.88em] text-[var(--crt-error)]">
        portfolios: project &ldquo;{slug}&rdquo; not found.
      </div>
    );
  }

  return (
    <section
      aria-label={`Project inspection: ${project.title}`}
      className="space-y-7"
    >
      {/* Header */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <StatusPill status={project.status} />
            <span className="font-mono text-[0.8em] text-[var(--crt-muted)]">
              {project.year} · {project.role}
            </span>
          </div>

          {onBackToList ? (
            <button
              type="button"
              onClick={onBackToList}
              className="cursor-pointer font-mono text-[0.8em] text-[var(--crt-muted)] transition-colors hover:text-[var(--crt-accent)]"
            >
              ← All projects
            </button>
          ) : null}
        </div>

        <Heading className="text-[1.35em] font-semibold tracking-tight text-[var(--crt-heading)]">
          {project.title}
        </Heading>

        <p className="max-w-[56ch] text-[0.94em] leading-relaxed text-[var(--crt-muted)]">
          {project.tagline}
        </p>
      </div>

      {/* Metrics Strip */}
      <dl className="grid grid-cols-1 gap-4 border-y border-[var(--crt-border)] py-4 sm:grid-cols-3">
        {project.metrics.map((metric, idx) => (
          <div key={metric.label} className="space-y-1">
            <dt className="font-mono text-[0.74em] tracking-[0.1em] text-[var(--crt-muted)] uppercase">
              {metric.label}
            </dt>
            <dd
              className={`font-mono text-[0.9em] font-semibold ${
                idx === 0 ? "text-[var(--crt-accent)]" : "text-[var(--crt-heading)]"
              }`}
            >
              {metric.value}
            </dd>
          </div>
        ))}
      </dl>

      {/* Overview */}
      <div className="max-w-[58ch] space-y-4">
        <p className="text-[0.92em] leading-[1.7] text-[var(--crt-fg)]">
          {project.summary}
        </p>

        <ul className="space-y-2.5 text-[0.87em] leading-[1.65] text-[var(--crt-muted)]">
          {project.highlights.map((item) => (
            <li key={item} className="flex gap-2.5">
              <span
                aria-hidden="true"
                className="mt-[0.62em] inline-block size-1 shrink-0 rounded-full bg-[var(--crt-accent)] opacity-75"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Stack & Links */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--crt-border)] pt-5">
        <p className="font-mono text-[0.78em] text-[var(--crt-muted)]">
          {project.stack.join(" · ")}
        </p>

        <div className="flex flex-wrap gap-2.5 text-[0.82em]">
          {project.liveUrl ? (
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-[0.48em] border border-[var(--crt-accent-border)] bg-[var(--crt-accent-soft)] px-3 py-1.5 font-mono text-[var(--crt-accent)] transition-colors hover:bg-[var(--crt-accent)] hover:text-[#08090a]"
            >
              <ExternalLinkIcon />
              <span>Live Preview</span>
            </a>
          ) : null}
          {project.repoUrl ? (
            <a
              href={project.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-[0.48em] border border-[var(--crt-border-strong)] px-3 py-1.5 font-mono text-[var(--crt-heading)] transition-colors hover:border-[var(--crt-accent-border)] hover:text-[var(--crt-accent)]"
            >
              <CodeBranchIcon />
              <span>Source Code</span>
            </a>
          ) : null}
        </div>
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
    <section aria-label="Contact Information" className="space-y-7">
      <div className="space-y-2">
        <div className="flex items-center gap-2 font-mono text-[0.76em] text-[var(--crt-accent)]">
          <span className="crt-live-dot" aria-hidden="true" />
          <span>{PROFILE.availability}</span>
        </div>
        <Heading className="text-[1.3em] font-semibold tracking-tight text-[var(--crt-heading)]">
          Direct Channels
        </Heading>
      </div>

      {/* Primary Email */}
      <div className="crt-card-elevated flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex items-center gap-3.5">
          <MailIcon className="text-[var(--crt-accent)]" />
          <div className="space-y-0.5">
            <p className="font-mono text-[0.72em] tracking-[0.12em] text-[var(--crt-muted)] uppercase">
              Email
            </p>
            <a
              href={`mailto:${CONTACT.email}`}
              className="text-[1.06em] font-semibold text-[var(--crt-heading)] underline decoration-[var(--crt-accent-border)] underline-offset-4 transition-colors hover:text-[var(--crt-accent)]"
            >
              {CONTACT.email}
            </a>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyEmail}
          aria-label="Copy email address"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[0.48em] border border-[var(--crt-accent-border)] bg-[var(--crt-accent-soft)] px-3.5 py-1.5 font-mono text-[0.84em] font-medium text-[var(--crt-accent)] transition-colors hover:bg-[var(--crt-accent)] hover:text-[#08090a]"
        >
          {!copied ? <CopyIcon /> : null}
          <span>{copied ? "✓ Copied!" : "Copy email"}</span>
        </button>
      </div>

      {/* Secondary Channels */}
      <dl className="grid grid-cols-1 gap-x-8 gap-y-5 border-t border-[var(--crt-border)] pt-5 sm:grid-cols-2">
        <div className="space-y-1">
          <dt className="flex items-center gap-1.5 font-mono text-[0.74em] tracking-[0.1em] text-[var(--crt-muted)] uppercase">
            <CodeBranchIcon className="text-[var(--crt-accent)] opacity-80" />
            <span>GitHub</span>
          </dt>
          <dd className="text-[0.9em]">
            <a
              href={CONTACT.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--crt-heading)] underline decoration-[var(--crt-border-strong)] underline-offset-4 transition-colors hover:text-[var(--crt-accent)]"
            >
              {CONTACT.githubHandle} ↗
            </a>
          </dd>
        </div>

        <div className="space-y-1">
          <dt className="flex items-center gap-1.5 font-mono text-[0.74em] tracking-[0.1em] text-[var(--crt-muted)] uppercase">
            <BriefcaseIcon className="text-[var(--crt-accent)] opacity-80" />
            <span>LinkedIn</span>
          </dt>
          <dd className="text-[0.9em]">
            <a
              href={CONTACT.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--crt-heading)] underline decoration-[var(--crt-border-strong)] underline-offset-4 transition-colors hover:text-[var(--crt-accent)]"
            >
              {CONTACT.linkedinHandle} ↗
            </a>
          </dd>
        </div>

        <div className="space-y-1">
          <dt className="flex items-center gap-1.5 font-mono text-[0.74em] tracking-[0.1em] text-[var(--crt-muted)] uppercase">
            <GlobeIcon className="text-[var(--crt-accent)] opacity-80" />
            <span>Timezone</span>
          </dt>
          <dd className="text-[0.88em] text-[var(--crt-fg)]">{CONTACT.timezone}</dd>
        </div>

        <div className="space-y-1">
          <dt className="flex items-center gap-1.5 font-mono text-[0.74em] tracking-[0.1em] text-[var(--crt-muted)] uppercase">
            <ClockIcon className="text-[var(--crt-accent)] opacity-80" />
            <span>Response</span>
          </dt>
          <dd className="text-[0.88em] text-[var(--crt-fg)]">
            {CONTACT.availability} ({CONTACT.responseWindow})
          </dd>
        </div>
      </dl>
    </section>
  );
}

export function HelpView() {
  const { executeCommand } = useConsoleContext();

  const coreCommands = [
    { cmd: "menu", desc: "Home overview" },
    { cmd: "portfolios", desc: "Selected projects" },
    { cmd: "work-history", desc: "Career timeline" },
    { cmd: "about", desc: "Bio, specs & skills" },
    { cmd: "contact", desc: "Email & socials" },
    { cmd: "cv", desc: "Download PDF CV" },
    { cmd: "clear", desc: "Reset terminal log" },
  ];

  const extraCommands = [
    "whoami",
    "ls",
    "cat readme.md",
    "neofetch",
    "theme default",
    "theme green",
    "theme amber",
    "reboot",
  ];

  return (
    <section aria-label="Command Reference" className="space-y-7">
      <div className="space-y-2">
        <SectionLabel title="CORE COMMANDS" right={<span className="font-mono text-[0.76em] text-[var(--crt-muted)]">Tab · ↑/↓ · Esc</span>} />
        <p className="max-w-[56ch] pt-1 text-[0.88em] text-[var(--crt-muted)]">
          Click any command below, use the top navigation, or type directly into the prompt.
        </p>
      </div>

      <ul className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
        {coreCommands.map((item) => (
          <li key={item.cmd}>
            <button
              type="button"
              aria-label={`Run command ${item.cmd}`}
              onClick={() => executeCommand(item.cmd)}
              className="flex w-full cursor-pointer items-baseline justify-between gap-3 rounded-[0.5em] px-2.5 py-2 text-left transition-colors hover:bg-[var(--crt-accent-soft)]"
            >
              <code className="font-mono text-[0.88em] font-semibold text-[var(--crt-accent)]">
                {item.cmd}
              </code>
              <span className="text-[0.84em] text-[var(--crt-muted)]">{item.desc}</span>
            </button>
          </li>
        ))}
      </ul>

      <div className="space-y-3 border-t border-[var(--crt-border)] pt-5">
        <p className="font-mono text-[0.74em] tracking-[0.12em] text-[var(--crt-muted)] uppercase">
          Extras &amp; Themes
        </p>
        <div className="flex flex-wrap gap-2">
          {extraCommands.map((cmd) => (
            <button
              key={cmd}
              type="button"
              aria-label={`Run command ${cmd}`}
              onClick={() => executeCommand(cmd)}
              className="crt-chip cursor-pointer text-[0.82em] transition-colors hover:border-[var(--crt-accent-border)] hover:text-[var(--crt-accent)]"
            >
              {cmd}
            </button>
          ))}
        </div>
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
        <div className="flex flex-wrap items-center gap-3 py-1 text-[0.9em]">
          <span className="font-mono font-semibold text-[var(--crt-accent)]">
            {PROFILE.handle}
          </span>
          <span className="text-[var(--crt-fg)]">
            {PROFILE.fullName} ({PROFILE.brand}) — {PROFILE.role}.
          </span>
        </div>
      );
    case "ls":
      return (
        <div className="flex flex-wrap gap-2.5 py-1 font-mono text-[0.86em]">
          {Object.keys(TERMINAL_FILES).map((file) => (
            <button
              key={file}
              type="button"
              aria-label={`Read file ${file}`}
              onClick={() => executeCommand(`cat ${file}`)}
              className="crt-chip cursor-pointer text-[var(--crt-accent)] hover:border-[var(--crt-accent-border)]"
            >
              {file}
            </button>
          ))}
          <span className="crt-chip text-[var(--crt-muted)]">cv/</span>
          <span className="crt-chip text-[var(--crt-muted)]">portfolios/</span>
        </div>
      );
    case "cat":
      return (
        <pre className="crt-card overflow-x-auto whitespace-pre-wrap p-4 font-mono text-[0.84em] leading-relaxed text-[var(--crt-fg)]">
          {TERMINAL_FILES[entry.fileName] ?? ""}
        </pre>
      );
    case "neofetch":
      return <AboutView />;
    case "sudo":
      return (
        <p className="py-1 font-mono text-[0.88em] text-[var(--crt-amber)]">
          {entry.message}
        </p>
      );
    case "theme":
      return (
        <p className="py-1 font-mono text-[0.88em] text-[var(--crt-accent)]">
          {entry.message}
        </p>
      );
    case "cv":
      return (
        <p className="py-1 text-[0.88em] text-[var(--crt-accent)]">
          Thermal Printer engaged — printing CV Receipt and downloading{" "}
          <code className="font-mono">{PROFILE.cvFileName}</code>...
        </p>
      );
    case "error":
      return (
        <div className="flex flex-wrap items-center justify-between gap-3 py-1 text-[0.88em]">
          <p className="font-mono text-[var(--crt-error)]">{entry.message}</p>
          <button
            type="button"
            aria-label="Open command guide"
            onClick={() => executeCommand("help")}
            className="crt-chip cursor-pointer text-[var(--crt-heading)] hover:border-[var(--crt-accent-border)] hover:text-[var(--crt-accent)]"
          >
            Run help →
          </button>
        </div>
      );
  }
}
