export type PowerState = "on" | "powering-off" | "off" | "booting";
export type BootPhase = "idle" | "loading" | "liftoff" | "logo" | "done";
export type SignalMode =
  | "idle"
  | "typing"
  | "navigating"
  | "printing"
  | "printed"
  | "error"
  | "off"
  | "booting";
export type PrinterState = "ready" | "printing" | "printed" | "dropping";
export type TextSizeStep = 0 | 1 | 2;
export type CrtTheme = "default" | "green" | "amber";
export type SocialChannel = "github" | "linkedin" | "email";
export type ActiveSubmenu = "menu" | "portfolios" | null;

export type KeypadKey =
  | "Esc"
  | "Up"
  | "Clear"
  | "Left"
  | "Down"
  | "Right"
  | "Enter";

export type ActiveKeypadMap = Partial<Record<KeypadKey, boolean>>;

export interface RecoilImpulse {
  /** Pitch angle in degrees (positive = top edge pushes inward in CSS 3D). */
  pitchDeg: number;
  /** Yaw angle in degrees (positive = right edge pushes inward). */
  yawDeg: number;
  /** Depth push in pixels/units along Z. */
  pushZ: number;
  /** Monotonically increasing impulse sequence counter. */
  sequence: number;
}

export interface ConsoleAudioHooks {
  onKeypress?: (key: string) => void;
  onSwitchToggle?: (nextPower: PowerState) => void;
  onSafetyCoverToggle?: (open: boolean) => void;
  onPrinterFeed?: () => void;
  onPrinterDrop?: () => void;
  onBootLogoChime?: () => void;
  onError?: () => void;
}

export type TerminalEntryPayload =
  | { kind: "menu"; routePath: "/" }
  | { kind: "about"; routePath: "/about" }
  | { kind: "work-history"; routePath: "/work-history" }
  | { kind: "portfolios"; routePath: "/portfolios" }
  | { kind: "portfolio-detail"; routePath: string; slug: string }
  | { kind: "contact"; routePath: "/contact" }
  | { kind: "help" }
  | { kind: "whoami" }
  | { kind: "ls" }
  | { kind: "cat"; fileName: string }
  | { kind: "neofetch" }
  | { kind: "sudo"; message: string }
  | { kind: "theme"; theme?: CrtTheme; message: string }
  | { kind: "cv" }
  | { kind: "error"; message: string };

export type TerminalEntry = TerminalEntryPayload & {
  id: string;
  command: string;
};

export interface MenuItem {
  readonly id: string;
  readonly label: string;
  readonly command: string;
  readonly hint: string;
}

export const MENU_ITEMS: readonly MenuItem[] = [
  { id: "portfolios", label: "Portfolios", command: "portfolios", hint: "selected work & case studies" },
  { id: "contact", label: "Contact", command: "contact", hint: "email, socials & availability" },
  { id: "work-history", label: "Work History", command: "work-history", hint: "career git-log timeline" },
  { id: "about", label: "About", command: "about", hint: "neofetch profile & skills" },
  { id: "help", label: "Help", command: "help", hint: "man page & easter eggs" },
  { id: "clear", label: "Clear", command: "clear", hint: "reset terminal history" },
] as const;

export const KEYPAD_KEYS: readonly KeypadKey[] = [
  "Esc",
  "Up",
  "Clear",
  "Left",
  "Down",
  "Right",
  "Enter",
] as const;

export const KEYPAD_GLYPH: Record<KeypadKey, string> = {
  Esc: "Esc",
  Up: "↑",
  Clear: "Clear",
  Left: "←",
  Down: "↓",
  Right: "→",
  Enter: "Enter",
};

export const KEYPAD_IMPULSE: Record<KeypadKey, { x: number; y: number }> = {
  Esc: { x: 0.35, y: 0.12 },
  Up: { x: 0.58, y: 0.12 },
  Clear: { x: 0.82, y: 0.12 },
  Left: { x: 0.35, y: 0.42 },
  Down: { x: 0.58, y: 0.42 },
  Right: { x: 0.82, y: 0.42 },
  Enter: { x: 0.65, y: 0.72 },
};
