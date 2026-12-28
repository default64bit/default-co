import { PORTFOLIOS, TERMINAL_FILES, getPortfolioBySlug } from "@/content/site";
import type { CrtTheme, TerminalEntryKind } from "./types";

export const CORE_COMMANDS = [
  "help",
  "menu",
  "about",
  "work",
  "work-history",
  "portfolios",
  "contact",
  "cv",
  "download",
  "clear",
] as const;

export const EASTER_EGG_COMMANDS = [
  "whoami",
  "ls",
  "cat",
  "neofetch",
  "sudo",
  "reboot",
  "theme",
] as const;

export const ALL_COMMANDS = [...CORE_COMMANDS, ...EASTER_EGG_COMMANDS] as const;

export const CRT_THEMES: readonly CrtTheme[] = ["default", "green", "amber"];

export interface ParsedCommandResult {
  action: "append" | "clear" | "reboot" | "print-cv" | "theme";
  entryKind?: TerminalEntryKind;
  routePath?: string;
  slug?: string;
  fileName?: string;
  message?: string;
  theme?: CrtTheme;
  isError?: boolean;
}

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
    case "home":
      return { action: "append", entryKind: "menu", routePath: "/" };
    case "help":
    case "man":
      return { action: "append", entryKind: "help" };
    case "about":
      return { action: "append", entryKind: "about", routePath: "/about" };
    case "work":
    case "work-history":
      return { action: "append", entryKind: "work-history", routePath: "/work-history" };
    case "portfolios":
    case "projects": {
      if (!arg) {
        return { action: "append", entryKind: "portfolios", routePath: "/portfolios" };
      }
      const slug = arg.toLowerCase();
      const project = getPortfolioBySlug(slug);
      if (project) {
        return {
          action: "append",
          entryKind: "portfolio-detail",
          routePath: `/portfolios/${project.slug}`,
          slug: project.slug,
        };
      }
      return {
        action: "append",
        entryKind: "error",
        isError: true,
        message: `portfolios: project "${arg}" not found. Run "portfolios" to list available slugs, or type "help".`,
      };
    }
    case "contact":
      return { action: "append", entryKind: "contact", routePath: "/contact" };
    case "cv":
    case "download":
      return { action: "print-cv", entryKind: "cv" };
    case "clear":
    case "cls":
      return { action: "clear", routePath: "/" };
    case "reboot":
      return { action: "reboot" };
    case "whoami":
      return { action: "append", entryKind: "whoami" };
    case "ls":
      return { action: "append", entryKind: "ls" };
    case "cat": {
      const target = arg.toLowerCase();
      if (!target) {
        return {
          action: "append",
          entryKind: "error",
          isError: true,
          message: `cat: missing file operand. Try "cat readme.md" or run "ls" (type "help" for commands).`,
        };
      }
      if (Object.prototype.hasOwnProperty.call(TERMINAL_FILES, target)) {
        return { action: "append", entryKind: "cat", fileName: target };
      }
      return {
        action: "append",
        entryKind: "error",
        isError: true,
        message: `cat: ${arg}: No such file or directory. Run "ls" to inspect files or type "help".`,
      };
    }
    case "neofetch":
      return { action: "append", entryKind: "neofetch" };
    case "sudo":
      return {
        action: "append",
        entryKind: "sudo",
        message: arg
          ? `sudo: permission denied for "${arg}" — nice try. Kasra keeps root keys offline.`
          : `sudo: permission denied — nice try. This Console runs in read-only visitor mode.`,
      };
    case "theme": {
      if (!arg) {
        return {
          action: "append",
          entryKind: "theme",
          message: "Available CRT phosphor themes: default, green, amber. Usage: theme <name>",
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
          entryKind: "theme",
          theme: normalizedTheme,
          message: `CRT phosphor palette switched to "${normalizedTheme}".`,
        };
      }
      return {
        action: "append",
        entryKind: "error",
        isError: true,
        message: `theme: unknown palette "${arg}". Choose default, green, or amber — or type "help".`,
      };
    }
    default:
      return {
        action: "append",
        entryKind: "error",
        isError: true,
        message: `dsh: ${cmd}: command not found — type "help" to see available commands.`,
      };
  }
}

export function autocompleteCommand(input: string): string {
  const leadingTrim = input.trimStart();
  if (!leadingTrim) return input;

  // Sub-argument completion: "portfolios <prefix>"
  const portfolioMatch = /^portfolios\s+([^\s]*)$/i.exec(leadingTrim);
  if (portfolioMatch) {
    const prefix = portfolioMatch[1].toLowerCase();
    const match = PORTFOLIOS.find((p) => p.slug.startsWith(prefix));
    return match ? `portfolios ${match.slug}` : input;
  }

  // Sub-argument completion: "theme <prefix>"
  const themeMatch = /^theme\s+([^\s]*)$/i.exec(leadingTrim);
  if (themeMatch) {
    const prefix = themeMatch[1].toLowerCase();
    const match = CRT_THEMES.find((t) => t.startsWith(prefix));
    return match ? `theme ${match}` : input;
  }

  // Sub-argument completion: "cat <prefix>"
  const catMatch = /^cat\s+([^\s]*)$/i.exec(leadingTrim);
  if (catMatch) {
    const prefix = catMatch[1].toLowerCase();
    const files = Object.keys(TERMINAL_FILES);
    const match = files.find((file) => file.startsWith(prefix));
    return match ? `cat ${match}` : input;
  }

  // Single token command name completion (prefer longer canonical matches like work-history over work when exact prefix)
  if (!leadingTrim.includes(" ")) {
    const prefix = leadingTrim.toLowerCase();
    const preferredOrder: readonly string[] = [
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
    const match = preferredOrder.find((cmd) => cmd.startsWith(prefix));
    return match ?? input;
  }

  return input;
}
