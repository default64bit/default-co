import { PORTFOLIOS, TERMINAL_FILES, getPortfolioBySlug } from "@/content/site";
import type { CrtTheme, TerminalEntryPayload } from "./types";

const AUTOCOMPLETE_COMMANDS: readonly string[] = [
  "work-history",
  "portfolios",
  "about",
  "contact",
  "help",
  "menu",
  "clear",
  "cv",
  "download",
  "work",
  "whoami",
  "neofetch",
  "reboot",
  "theme",
  "sudo",
  "cat",
  "ls",
];

const CRT_THEMES: readonly CrtTheme[] = ["default", "green", "amber"];

export interface CommandSuggestion {
  readonly command: string;
  readonly label: string;
  readonly description: string;
  readonly insertOnly?: boolean;
}

export const COMMAND_DIRECTORY: readonly CommandSuggestion[] = [
  { command: "portfolios", label: "Portfolios", description: "Browse selected projects & case studies" },
  { command: "work-history", label: "Work History", description: "Career timeline & roles" },
  { command: "about", label: "About", description: "Profile, bio, specs & skill matrix" },
  { command: "contact", label: "Contact", description: "Email, GitHub, LinkedIn & availability" },
  { command: "cv", label: "Download CV", description: "Print receipt & download PDF resume" },
  { command: "help", label: "Command Guide", description: "All commands, shortcuts & extras" },
  { command: "menu", label: "Home Menu", description: "Return to the main overview" },
  { command: "clear", label: "Clear Screen", description: "Reset terminal history" },
  { command: "theme ", label: "Switch Theme", description: "Try default, green, or amber", insertOnly: true },
  { command: "whoami", label: "Who Am I", description: "Quick identity readout" },
  { command: "ls", label: "List Files", description: "Inspect virtual workspace files" },
  { command: "cat ", label: "Read File", description: "Open readme.md, bio.txt, skills.json", insertOnly: true },
  { command: "neofetch", label: "System Specs", description: "Hardware & profile summary" },
  { command: "reboot", label: "Reboot Console", description: "Replay the startup sequence" },
];

export function getCommandSuggestions(rawInput: string, limit = 5): CommandSuggestion[] {
  const trimmed = rawInput.trimStart();
  if (!trimmed) {
    return COMMAND_DIRECTORY.slice(0, 8);
  }

  const lower = trimmed.toLowerCase();

  if (lower.startsWith("portfolios ")) {
    const slugQuery = lower.slice("portfolios ".length).trim();
    return PORTFOLIOS.filter(
      (p) =>
        p.slug.includes(slugQuery) ||
        p.title.toLowerCase().includes(slugQuery),
    )
      .slice(0, limit)
      .map((p) => ({
        command: `portfolios ${p.slug}`,
        label: p.title,
        description: p.tagline,
      }));
  }

  if (lower.startsWith("theme ")) {
    const themeQuery = lower.slice("theme ".length).trim();
    return CRT_THEMES.filter((t) => t.startsWith(themeQuery)).map((t) => ({
      command: `theme ${t}`,
      label: `Theme: ${t}`,
      description:
        t === "default"
          ? "Modern obsidian & emerald"
          : t === "green"
            ? "Classic phosphor green"
            : "Warm amber monochrome",
    }));
  }

  if (lower.startsWith("cat ")) {
    const fileQuery = lower.slice("cat ".length).trim();
    return Object.keys(TERMINAL_FILES)
      .filter((f) => f.startsWith(fileQuery))
      .slice(0, limit)
      .map((f) => ({
        command: `cat ${f}`,
        label: f,
        description: `Read ${f}`,
      }));
  }

  const startsWithMatches = COMMAND_DIRECTORY.filter(
    (item) =>
      item.command.trim().startsWith(lower) ||
      item.label.toLowerCase().startsWith(lower),
  );
  const containsMatches = COMMAND_DIRECTORY.filter(
    (item) =>
      !startsWithMatches.includes(item) &&
      (item.command.includes(lower) ||
        item.label.toLowerCase().includes(lower) ||
        item.description.toLowerCase().includes(lower)),
  );

  return [...startsWithMatches, ...containsMatches].slice(0, limit);
}

export type ParsedCommandResult =
  | { action: "append"; payload: TerminalEntryPayload; isError?: boolean }
  | { action: "clear"; routePath: "/" }
  | { action: "reboot" }
  | { action: "print-cv"; payload: { kind: "cv" } }
  | { action: "theme"; theme: CrtTheme; payload: { kind: "theme"; theme: CrtTheme; message: string } };

export function routeToCommand(pathname: string): string | null {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (normalized === "/") return "menu";
  if (normalized === "/about") return "about";
  if (normalized === "/work-history") return "work-history";
  if (normalized === "/portfolios") return "portfolios";
  if (normalized === "/contact") return "contact";
  if (normalized.startsWith("/portfolios/")) {
    const slug = normalized.slice("/portfolios/".length);
    if (slug && getPortfolioBySlug(slug)) {
      return `portfolios ${slug}`;
    }
  }
  return null;
}

export function parseCommand(rawInput: string): ParsedCommandResult {
  const trimmed = rawInput.trim();
  const [cmdRaw = "", ...rest] = trimmed.split(/\s+/);
  const cmd = cmdRaw.toLowerCase();
  const arg = rest.join(" ").trim();

  switch (cmd) {
    case "":
    case "menu":
      return { action: "append", payload: { kind: "menu", routePath: "/" } };
    case "help":
      return { action: "append", payload: { kind: "help" } };
    case "about":
      return { action: "append", payload: { kind: "about", routePath: "/about" } };
    case "work":
    case "work-history":
      return {
        action: "append",
        payload: { kind: "work-history", routePath: "/work-history" },
      };
    case "portfolios": {
      if (!arg) {
        return {
          action: "append",
          payload: { kind: "portfolios", routePath: "/portfolios" },
        };
      }
      const slug = arg.toLowerCase();
      const project = getPortfolioBySlug(slug);
      if (project) {
        return {
          action: "append",
          payload: {
            kind: "portfolio-detail",
            routePath: `/portfolios/${project.slug}`,
            slug: project.slug,
          },
        };
      }
      return {
        action: "append",
        isError: true,
        payload: {
          kind: "error",
          message: `portfolios: project "${arg}" not found. Run "portfolios" to list available slugs, or type "help".`,
        },
      };
    }
    case "contact":
      return { action: "append", payload: { kind: "contact", routePath: "/contact" } };
    case "cv":
    case "download":
      return { action: "print-cv", payload: { kind: "cv" } };
    case "clear":
      return { action: "clear", routePath: "/" };
    case "reboot":
      return { action: "reboot" };
    case "whoami":
      return { action: "append", payload: { kind: "whoami" } };
    case "ls":
      return { action: "append", payload: { kind: "ls" } };
    case "cat": {
      const target = arg.toLowerCase();
      if (!target) {
        return {
          action: "append",
          isError: true,
          payload: {
            kind: "error",
            message: `cat: missing file operand. Try "cat readme.md" or run "ls" (type "help" for commands).`,
          },
        };
      }
      if (Object.prototype.hasOwnProperty.call(TERMINAL_FILES, target)) {
        return { action: "append", payload: { kind: "cat", fileName: target } };
      }
      return {
        action: "append",
        isError: true,
        payload: {
          kind: "error",
          message: `cat: ${arg}: No such file or directory. Run "ls" to inspect files or type "help".`,
        },
      };
    }
    case "neofetch":
      return { action: "append", payload: { kind: "neofetch" } };
    case "sudo":
      return {
        action: "append",
        payload: {
          kind: "sudo",
          message: arg
            ? `sudo: permission denied for "${arg}" — nice try. Kasra keeps root keys offline.`
            : `sudo: permission denied — nice try. This Console runs in read-only visitor mode.`,
        },
      };
    case "theme": {
      if (!arg) {
        return {
          action: "append",
          payload: {
            kind: "theme",
            message:
              "Available CRT phosphor themes: default, green, amber. Usage: theme <name>",
          },
        };
      }
      const normalizedTheme = arg.toLowerCase();
      if (
        normalizedTheme === "default" ||
        normalizedTheme === "green" ||
        normalizedTheme === "amber"
      ) {
        return {
          action: "theme",
          theme: normalizedTheme,
          payload: {
            kind: "theme",
            theme: normalizedTheme,
            message: `CRT phosphor palette switched to "${normalizedTheme}".`,
          },
        };
      }
      return {
        action: "append",
        isError: true,
        payload: {
          kind: "error",
          message: `theme: unknown palette "${arg}". Choose default, green, or amber — or type "help".`,
        },
      };
    }
    default:
      return {
        action: "append",
        isError: true,
        payload: {
          kind: "error",
          message: `dsh: ${cmd}: command not found — type "help" to see available commands.`,
        },
      };
  }
}

function completeSubArgument(
  input: string,
  commandPrefix: string,
  candidates: readonly string[],
): string | null {
  const matcher = new RegExp(`^${commandPrefix}\\s+([^\\s]*)$`, "i");
  const match = matcher.exec(input);
  if (!match) return null;
  const prefix = match[1].toLowerCase();
  const hit = candidates.find((candidate) => candidate.startsWith(prefix));
  return hit ? `${commandPrefix} ${hit}` : input;
}

export function autocompleteCommand(input: string): string {
  const leadingTrim = input.trimStart();
  if (!leadingTrim) return input;

  const portfolioCompletion = completeSubArgument(
    leadingTrim,
    "portfolios",
    PORTFOLIOS.map((p) => p.slug),
  );
  if (portfolioCompletion !== null) return portfolioCompletion;

  const themeCompletion = completeSubArgument(leadingTrim, "theme", CRT_THEMES);
  if (themeCompletion !== null) return themeCompletion;

  const fileCompletion = completeSubArgument(
    leadingTrim,
    "cat",
    Object.keys(TERMINAL_FILES),
  );
  if (fileCompletion !== null) return fileCompletion;

  if (!leadingTrim.includes(" ")) {
    const prefix = leadingTrim.toLowerCase();
    const match = AUTOCOMPLETE_COMMANDS.find((cmd) => cmd.startsWith(prefix));
    return match ?? input;
  }

  return input;
}
