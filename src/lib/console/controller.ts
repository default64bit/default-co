import { CONTACT } from "@/content/site";
import { parseCommand, routeToCommand } from "./commands";
import type {
  ActiveSubmenu,
  PrinterState,
  RecoilImpulse,
  SignalMode,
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

export function getSignalDotClass(mode: SignalMode): string {
  switch (mode) {
    case "off":
      return "bg-zinc-700";
    case "error":
      return "bg-red-500";
    case "printing":
      return "bg-amber-400";
    case "printed":
      return "bg-emerald-400";
    case "navigating":
      return "bg-sky-400";
    case "booting":
      return "bg-zinc-100";
    default:
      return "bg-rose-500";
  }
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
  impulseX: number;
} {
  switch (channel) {
    case "github":
      return { href: CONTACT.githubUrl, external: true, impulseX: 0.42 };
    case "linkedin":
      return { href: CONTACT.linkedinUrl, external: true, impulseX: 0.64 };
    case "email":
      return { href: `mailto:${CONTACT.email}`, external: false, impulseX: 0.85 };
  }
}
