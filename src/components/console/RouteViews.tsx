"use client";

import { useConsoleContext } from "./ConsoleContext";
import {
  AboutView,
  ContactView,
  LandingMenuView,
  PortfolioDetailView,
  PortfoliosListView,
  WorkHistoryView,
} from "./TerminalViews";

function InitialCommandLine({ command }: { command: string }) {
  return (
    <div className="mb-2 flex items-center gap-1.5 text-[0.82em] opacity-75">
      <span className="text-[var(--crt-accent)]">root@default.co:~$</span>
      <span className="text-[var(--crt-heading)]">{command}</span>
    </div>
  );
}

export function HomeRouteView() {
  const { selectedMenuIndex, executeCommand } = useConsoleContext();
  return (
    <article>
      <InitialCommandLine command="menu" />
      <LandingMenuView
        selectedIndex={selectedMenuIndex}
        isPrimaryHeading
        onSelectCommand={executeCommand}
      />
    </article>
  );
}

export function AboutRouteView() {
  return (
    <article>
      <InitialCommandLine command="about" />
      <AboutView isPrimaryHeading />
    </article>
  );
}

export function WorkHistoryRouteView() {
  return (
    <article>
      <InitialCommandLine command="work-history" />
      <WorkHistoryView isPrimaryHeading />
    </article>
  );
}

export function PortfoliosRouteView() {
  const { selectedPortfolioIndex, executeCommand } = useConsoleContext();
  return (
    <article>
      <InitialCommandLine command="portfolios" />
      <PortfoliosListView
        selectedSlugIndex={selectedPortfolioIndex}
        isPrimaryHeading
        onInspectSlug={(slug) => executeCommand(`portfolios ${slug}`)}
      />
    </article>
  );
}

export function PortfolioDetailRouteView({ slug }: { slug: string }) {
  const { executeCommand } = useConsoleContext();
  return (
    <article>
      <InitialCommandLine command={`portfolios ${slug}`} />
      <PortfolioDetailView
        slug={slug}
        isPrimaryHeading
        onBackToList={() => executeCommand("portfolios")}
      />
    </article>
  );
}

export function ContactRouteView() {
  return (
    <article>
      <InitialCommandLine command="contact" />
      <ContactView isPrimaryHeading />
    </article>
  );
}
