import type { SignalMode } from "@/lib/console/types";

export const columns = 45;
export const rows = 25;

export type SignalTone = "cyan" | "amber" | "green" | "red" | "off";

export interface SignalPalette {
  readonly tone: SignalTone;
  readonly outer: string;
  readonly core: string;
  readonly glow: string;
  readonly glowSoft: string;
}

const PALETTES = {
  cyan: {
    tone: "cyan",
    outer: "#19d4ff",
    core: "#c8f6ff",
    glow: "#00c4ffc9",
    glowSoft: "#00b8ff44",
  },
  typingAmber: {
    tone: "amber",
    outer: "#ffbe1a",
    core: "#fff2b8",
    glow: "#ffae00cc",
    glowSoft: "#ff9e0044",
  },
  printingAmber: {
    tone: "amber",
    outer: "#ff8c14",
    core: "#ffdf9e",
    glow: "#ff7e00cc",
    glowSoft: "#ff730044",
  },
  green: {
    tone: "green",
    outer: "#1fe67a",
    core: "#c9ffe2",
    glow: "#18e070cc",
    glowSoft: "#14d86444",
  },
  red: {
    tone: "red",
    outer: "#ff174e",
    core: "#ffb8cc",
    glow: "#ff004cc9",
    glowSoft: "#ff004842",
  },
  off: {
    tone: "off",
    outer: "transparent",
    core: "transparent",
    glow: "transparent",
    glowSoft: "transparent",
  },
} as const satisfies Record<string, SignalPalette>;

export function signalColor(mode: SignalMode, seconds: number): SignalPalette {
  switch (mode) {
    case "idle":
      return PALETTES.cyan;
    case "typing":
      return PALETTES.typingAmber;
    case "printing":
      return PALETTES.printingAmber;
    case "printed":
      return PALETTES.green;
    case "error":
      return PALETTES.red;
    case "navigating":
      return seconds < 0.2 ? PALETTES.cyan : PALETTES.green;
    case "booting":
      if (seconds < 0.75) return PALETTES.printingAmber;
      if (seconds < 1.75) return PALETTES.cyan;
      return PALETTES.green;
    case "off":
      return PALETTES.off;
  }
}

// Pixel intensities before the phosphor decay. Timings are in seconds so
// dropped frames never put the meter behind the printer or boot sequence.
export function signalFrame(mode: SignalMode, seconds: number, strike = 1) {
  const pixels = new Uint8Array(columns * rows);
  const dot = (x: number, y: number, level = 255) => {
    pixels[y * columns + x] = level;
  };

  function rails(fraction: number) {
    const edge = Math.round(43 * Math.min(1, fraction));
    for (let x = 1; x <= 43; x++) {
      dot(x, 9, 170);
      dot(x, 15, 170);
      if (x > edge) continue;
      for (let y = 10; y <= 14; y++) dot(x, y, x === edge ? 255 : 210);
    }
  }

  function banks(filled: number) {
    for (let i = 0; i < 4; i++) {
      const height = Math.round(7 * Math.min(1, Math.max(0, filled - i)));
      for (let x = 2 + 11 * i; x < 10 + 11 * i; x++) {
        dot(x, 23, 200);
        for (let j = 0; j < height; j++) {
          dot(x, 20 - j * 3);
          dot(x, 19 - j * 3, 230);
        }
      }
    }
  }

  function stamp(t: number, error = false) {
    const radius = 11.7 * (1 - Math.pow(Math.max(0, 1 - t / 0.16), 3));
    const reveal = Math.min(1, t / 0.23);
    for (let y = -12; y <= 12; y++) {
      for (let x = -12; x <= 12; x++) {
        if (x * x + y * y > radius * radius) continue;
        const cross =
          Math.abs(Math.abs(x) - Math.abs(y)) <= 1 && Math.abs(x) <= 6 && Math.abs(y) <= 6;
        const check = Math.abs(y - (5 - Math.abs(x + 2))) <= 1 && x >= -7 && x <= 8;
        if ((error ? cross : check) && x <= reveal * 16 - 8) continue;
        dot(22 + x, 12 + y);
      }
    }
  }

  switch (mode) {
    case "idle":
      for (let x = 0; x < columns; x++) {
        const p = x - 22;
        const envelope = Math.exp(-0.006 * p * p);
        const wave =
          0.48 +
          0.28 * Math.cos(p * 0.62 + seconds * 4.4) +
          0.22 * Math.cos(p * 1.38 + seconds * 6.2);
        const amplitude = Math.round(11 * envelope * wave);
        for (let y = -amplitude; y <= amplitude; y++) {
          dot(x, 12 + y, Math.round(112 + 143 * envelope));
        }
      }
      break;
    case "booting":
      if (seconds < 0.75) rails(seconds / 0.63);
      else if (seconds < 1.75) banks((seconds - 0.78) / 0.17);
      else stamp(seconds - 1.75);
      break;
    case "typing":
      banks(((strike - 1) % 4) + Math.min(1, seconds / 0.115));
      break;
    case "navigating":
      if (seconds < 0.2) banks(seconds / 0.05);
      else stamp(seconds - 0.2);
      break;
    case "printing":
      rails(seconds / 1.1);
      break;
    case "printed":
    case "error":
      stamp(seconds, mode === "error");
      break;
    case "off":
      break;
  }
  return pixels;
}
