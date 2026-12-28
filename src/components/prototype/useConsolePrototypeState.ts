"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type PowerState = "on" | "powering-off" | "off" | "booting";
export type SignalMode = "idle" | "typing" | "navigating" | "printing" | "printed" | "error" | "off" | "booting";
export type PrinterState = "ready" | "printing" | "printed" | "dropping";
export type TextSizeStep = 0 | 1 | 2;
export type KeypadKey = "Esc" | "Up" | "Clear" | "Left" | "Down" | "Right" | "Enter";

export interface RecoilImpulse {
  rx: number; // pitch degrees (positive = top tilts toward viewer / bottom pushes in)
  ry: number; // yaw degrees (positive = right side pushes in)
  tz: number; // subtle z push
  seq: number;
}

export const MENU_ITEMS = [
  "Portfolios",
  "Contact",
  "Clear",
  "Work History",
  "About",
  "Help",
] as const;

export interface ConsolePrototypeState {
  power: PowerState;
  bootPhase: "idle" | "loading" | "liftoff" | "logo" | "done";
  bootProgress: number;
  safetyCoverOpen: boolean;
  alertBeaconActive: boolean;
  signalMode: SignalMode;
  printerState: PrinterState;
  textSize: TextSizeStep;
  selectedIndex: number;
  activeKeys: Record<string, boolean>;
  lastAction: string;
  recoil: RecoilImpulse;
  history: { cmd: string; output: string }[];
  // Actions
  toggleSafetyCover: () => void;
  togglePowerSwitch: () => void;
  pressKeypad: (key: KeypadKey, impulseX: number, impulseY: number) => void;
  triggerPrinter: () => void;
  cycleTextSize: (delta: -1 | 1) => void;
  triggerRecoil: (xNorm: number, yNorm: number, strength?: number) => void;
}

export function useConsolePrototypeState(): ConsolePrototypeState {
  const [power, setPower] = useState<PowerState>("on");
  const [bootPhase, setBootPhase] = useState<"idle" | "loading" | "liftoff" | "logo" | "done">("idle");
  const [bootProgress, setBootProgress] = useState(0);
  const [safetyCoverOpen, setSafetyCoverOpen] = useState(false);
  const [signalMode, setSignalMode] = useState<SignalMode>("idle");
  const [printerState, setPrinterState] = useState<PrinterState>("ready");
  const [textSize, setTextSize] = useState<TextSizeStep>(1);
  const [selectedIndex, setSelectedIndex] = useState(1); // "> Contact" like Figma
  const [activeKeys, setActiveKeys] = useState<Record<string, boolean>>({});
  const [lastAction, setLastAction] = useState("Ready — click Safety Cover, Keypad, or Download PDF");
  const [recoil, setRecoil] = useState<RecoilImpulse>({ rx: 0, ry: 0, tz: 0, seq: 0 });
  const [history, setHistory] = useState<{ cmd: string; output: string }[]>([]);

  const timersRef = useRef<number[]>([]);
  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const triggerRecoil = useCallback((xNorm: number, yNorm: number, strength = 1) => {
    // xNorm: -1 (left) to +1 (right); yNorm: -1 (top) to +1 (bottom)
    // Pressing right pushes right side back -> rotateY(+); pressing bottom pushes bottom back -> rotateX(-)
    setRecoil((prev) => ({
      rx: -yNorm * 5.2 * strength,
      ry: xNorm * 6.0 * strength,
      tz: -8 * strength,
      seq: prev.seq + 1,
    }));
  }, []);

  const flashSignal = useCallback(
    (mode: SignalMode, durationMs = 550) => {
      setSignalMode(mode);
      schedule(() => {
        setSignalMode((cur) => (cur === mode ? "idle" : cur));
      }, durationMs);
    },
    [schedule],
  );

  const toggleSafetyCover = useCallback(() => {
    triggerRecoil(0.85, -0.75, 0.85);
    setSafetyCoverOpen((open) => {
      const next = !open;
      setLastAction(next ? "Safety Cover OPEN → Alert Beacon ACTIVE" : "Safety Cover CLOSED");
      return next;
    });
  }, [triggerRecoil]);

  const runBootSequence = useCallback(() => {
    clearTimers();
    setPower("booting");
    setSignalMode("booting");
    setBootPhase("loading");
    setBootProgress(0);
    setLastAction("Boot Sequence: Rocket loading → smoke lift-off → /Default");

    let step = 0;
    const interval = window.setInterval(() => {
      step += 1;
      const pct = Math.min(100, step * 10);
      setBootProgress(pct);
      if (pct >= 100) {
        window.clearInterval(interval);
        setBootPhase("liftoff");
        schedule(() => {
          setBootPhase("logo");
        }, 780);
        schedule(() => {
          setBootPhase("done");
          setPower("on");
          setSignalMode("idle");
          setHistory([]);
          setSelectedIndex(1);
          setLastAction("Console ONLINE — Boot Sequence complete");
        }, 1850);
      }
    }, 90);
    timersRef.current.push(interval as unknown as number);
  }, [clearTimers, schedule]);

  const togglePowerSwitch = useCallback(() => {
    if (!safetyCoverOpen) {
      setSafetyCoverOpen(true);
      triggerRecoil(0.85, -0.7, 0.7);
      setLastAction("Flipped Safety Cover open — click Power Switch again to toggle");
      return;
    }

    triggerRecoil(0.85, -0.7, 1.35);

    if (power === "on" || power === "booting") {
      clearTimers();
      setPower("powering-off");
      setSignalMode("off");
      setLastAction("Power Switch OFF → CRT beam collapse");
      schedule(() => {
        setPower("off");
      }, 420);
      schedule(() => {
        setSafetyCoverOpen(false);
      }, 900);
    } else {
      runBootSequence();
      schedule(() => {
        setSafetyCoverOpen(false);
      }, 700);
    }
  }, [safetyCoverOpen, power, triggerRecoil, clearTimers, schedule, runBootSequence]);

  const pressKeypad = useCallback(
    (key: KeypadKey, impulseX: number, impulseY: number) => {
      setActiveKeys((prev) => ({ ...prev, [key]: true }));
      schedule(() => {
        setActiveKeys((prev) => ({ ...prev, [key]: false }));
      }, 170);

      triggerRecoil(impulseX, impulseY, key === "Enter" ? 1.25 : 0.95);

      if (power !== "on") {
        setLastAction(`Key ${key} pressed (Console is OFF)`);
        return;
      }

      flashSignal("typing", 420);
      setLastAction(`Navigation Keypad → ${key}`);

      if (key === "Up") {
        setSelectedIndex((i) => (i - 1 + MENU_ITEMS.length) % MENU_ITEMS.length);
      } else if (key === "Down") {
        setSelectedIndex((i) => (i + 1) % MENU_ITEMS.length);
      } else if (key === "Clear") {
        setHistory([]);
      } else if (key === "Esc") {
        setSelectedIndex(0);
      } else if (key === "Enter") {
        const chosen = MENU_ITEMS[selectedIndex];
        if (chosen === "Clear") {
          setHistory([]);
        } else {
          flashSignal("navigating", 650);
          setHistory((prev) => [
            ...prev.slice(-4),
            {
              cmd: chosen.toLowerCase().replace(" ", "-"),
              output: `[${chosen}] rendered in terminal buffer — press Clear to reset`,
            },
          ]);
        }
      }
    },
    [power, selectedIndex, triggerRecoil, flashSignal, schedule],
  );

  const triggerPrinter = useCallback(() => {
    triggerRecoil(0.65, 0.85, 1.1);
    if (power !== "on" || printerState !== "ready") return;
    setPrinterState("printing");
    setSignalMode("printing");
    setLastAction("Thermal Printer → PRINTING CV Receipt...");

    schedule(() => {
      setPrinterState("printed");
      setSignalMode("printed");
      setLastAction("Thermal Printer → PRINTED (dropping receipt)");
    }, 1350);

    schedule(() => {
      setPrinterState("dropping");
    }, 1850);

    schedule(() => {
      setPrinterState("ready");
      setSignalMode("idle");
      setLastAction("Thermal Printer → READY");
    }, 2600);
  }, [power, printerState, triggerRecoil, schedule]);

  const cycleTextSize = useCallback(
    (delta: -1 | 1) => {
      triggerRecoil(-0.92, -0.25, 0.7);
      setTextSize((cur) => {
        const next = Math.max(0, Math.min(2, cur + delta)) as TextSizeStep;
        setLastAction(`Text-Size Wheel → ${["Small (A-)", "Medium", "Large (A+)"][next]}`);
        return next;
      });
    },
    [triggerRecoil],
  );

  // Physical keyboard mirroring (Up / Down / Enter / Esc / Ctrl+L)
  // Leaves Left/Right free for PrototypeSwitcher when no input is focused
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        pressKeypad("Up", 0.45, -0.05);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        pressKeypad("Down", 0.45, 0.25);
      } else if (e.key === "Enter") {
        e.preventDefault();
        pressKeypad("Enter", 0.82, 0.1);
      } else if (e.key === "Escape") {
        e.preventDefault();
        pressKeypad("Esc", 0.2, -0.05);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") {
        e.preventDefault();
        pressKeypad("Clear", 0.65, -0.05);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pressKeypad]);

  return {
    power,
    bootPhase,
    bootProgress,
    safetyCoverOpen,
    alertBeaconActive: safetyCoverOpen,
    signalMode,
    printerState,
    textSize,
    selectedIndex,
    activeKeys,
    lastAction,
    recoil,
    history,
    toggleSafetyCover,
    togglePowerSwitch,
    pressKeypad,
    triggerPrinter,
    cycleTextSize,
    triggerRecoil,
  };
}
