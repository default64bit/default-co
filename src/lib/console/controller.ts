import { CONTACT } from "@/content/site";
import { parseCommand, routeToCommand } from "./commands";
import type {
  ActiveSubmenu,
  PrinterState,
  RecoilImpulse,
  SocialChannel,
  TerminalEntry,
  TerminalEntryPayload,
  TextSizeStep,
} from "./types";

export const INITIAL_RECOIL: RecoilImpulse = {
  pitchDeg: 0,
  yawDeg: 0,
  pushZ: 0,
  sequence: 0,
};

export function createRecoilImpulse(
  previous: RecoilImpulse,
  xNorm: number,
  yNorm: number,
  strength = 1,
): RecoilImpulse {
  return {
    pitchDeg: Number((-yNorm * 5.2 * strength).toFixed(3)),
    yawDeg: Number((xNorm * 6.0 * strength).toFixed(3)),
    pushZ: Number((-8 * strength).toFixed(3)),
    sequence: previous.sequence + 1,
  };
}

export function getPrinterStatusLabel(
  printerState: PrinterState,
): "READY" | "PRINTING" | "PRINTED" {
  if (printerState === "printing") return "PRINTING";
  if (printerState === "printed") return "PRINTED";
  return "READY";
}

export function stepTextSize(current: TextSizeStep, delta: -1 | 1): TextSizeStep {
  return Math.max(0, Math.min(2, current + delta)) as TextSizeStep;
}

export function cycleTextSize(current: TextSizeStep): TextSizeStep {
  return ((current + 1) % 3) as TextSizeStep;
}

export function submenuForRoute(pathname: string): ActiveSubmenu {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (normalized === "/") return "menu";
  if (normalized === "/portfolios") return "portfolios";
  return null;
}

export function submenuForEntryKind(kind: TerminalEntryPayload["kind"]): ActiveSubmenu {
  if (kind === "menu") return "menu";
  if (kind === "portfolios") return "portfolios";
  return null;
}

export function routePathOfEntry(entry: TerminalEntry): string | undefined {
  return "routePath" in entry ? entry.routePath : undefined;
}

export function createEntryForRoute(pathname: string, id: string): TerminalEntry {
  const command = routeToCommand(pathname) ?? "menu";
  const parsed = parseCommand(command);
  if (parsed.action === "append") {
    return { id, command, ...parsed.payload };
  }
  return { id, command: "menu", kind: "menu", routePath: "/" };
}

export function getSocialLinkConfig(channel: SocialChannel): {
  href: string;
  external: boolean;
} {
  switch (channel) {
    case "github":
      return { href: CONTACT.githubUrl, external: true };
    case "linkedin":
      return { href: CONTACT.linkedinUrl, external: true };
    case "email":
      return { href: `mailto:${CONTACT.email}`, external: false };
  }
}
