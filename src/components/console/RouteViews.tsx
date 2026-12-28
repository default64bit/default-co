"use client";

import { useConsoleContext } from "./ConsoleContext";
import {
  AboutView,
  CommandPromptLine,
  ContactView,
  LandingMenuView,
  PortfolioDetailView,
  PortfoliosListView,
  WorkHistoryView,
} from "./TerminalViews";

export function HomeRouteView() {
  const { selectedMenuIndex, executeCommand } = useConsoleContext();
  return (
    <article>
      <CommandPromptLine command="menu" />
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
      <CommandPromptLine command="about" />
      <AboutView isPrimaryHeading />
    </article>
  );
}

export function WorkHistoryRouteView() {
  return (
    <article>
      <CommandPromptLine command="work-history" />
      <WorkHistoryView isPrimaryHeading />
    </article>
  );
}

export function PortfoliosRouteView() {
  const { selectedPortfolioIndex, executeCommand } = useConsoleContext();
  return (
    <article>
      <CommandPromptLine command="portfolios" />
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
      <CommandPromptLine command={`portfolios ${slug}`} />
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
      <CommandPromptLine command="contact" />
      <ContactView isPrimaryHeading />
    </article>
  );
}
