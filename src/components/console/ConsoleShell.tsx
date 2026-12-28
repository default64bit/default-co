"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { motion, useMotionValue, useSpring } from "motion/react";
import { CONTACT, PORTFOLIOS, PROFILE } from "@/content/site";
import {
  autocompleteCommand,
  parseCommand,
  routeToCommand,
} from "@/lib/console/commands";
import {
  readStoredCrtTheme,
  readStoredTextSize,
  subscribePreferences,
  writeStoredCrtTheme,
  writeStoredTextSize,
} from "@/lib/console/preferences";
import {
  KEYPAD_IMPULSE,
  MENU_ITEMS,
  type BootPhase,
  type ConsoleAudioHooks,
  type CrtTheme,
  type KeypadKey,
  type PowerState,
  type PrinterState,
  type RecoilImpulse,
  type SignalMode,
  type TerminalEntry,
  type TextSizeStep,
} from "@/lib/console/types";
import { ConsoleContext } from "./ConsoleContext";
import { TerminalEntryOutput } from "./TerminalViews";

export interface ConsoleShellProps {
  /** Initial SSG route rendered inside the persistent Console layout (e.g. "/", "/about"). */
  initialRoute?: string;
  /** Server-rendered route content injected from Next.js App Router page.tsx. */
  children?: ReactNode;
  /** Optional audio foley lifecycle hooks (no-ops by default). */
  audioHooks?: ConsoleAudioHooks;
  /** Optional custom CV download trigger (defaults to anchor download). */
  onDownloadCv?: (cvPath: string, fileName: string) => void;
  /** Optional procedural 3D hardware canvas component adapter. */
  HardwareViewport?: ComponentType<{ state: ConsoleViewportProps }>;
  /** Optional CRT glass overlay component. */
  CrtOverlay?: ComponentType<{
    power: PowerState;
    alertActive: boolean;
    theme: CrtTheme;
    reducedMotion: boolean;
  }>;
  /** Optional Boot Sequence overlay component. */
  BootOverlay?: ComponentType<{
    power: PowerState;
    bootPhase: BootPhase;
    bootProgress: number;
    reducedMotion: boolean;
    onSkip: () => void;
  }>;
}

export interface ConsoleViewportProps {
  power: PowerState;
  bootPhase: BootPhase;
  safetyCoverOpen: boolean;
  alertBeaconActive: boolean;
  signalMode: SignalMode;
  printerState: PrinterState;
  textSize: TextSizeStep;
  activeKeys: Record<string, boolean>;
  recoil: RecoilImpulse;
  reducedMotion: boolean;
  isMobileLayout: boolean;
  onToggleSafetyCover: () => void;
  onTogglePowerSwitch: () => void;
  onPressKeypad: (key: KeypadKey) => void;
  onTriggerPrinter: () => void;
  onStepTextSize: (delta: -1 | 1) => void;
  onSocialAction: (channel: "github" | "linkedin" | "email") => void;
}

const TEXT_SIZE_CLASSES: Record<TextSizeStep, string> = {
  0: "text-[11px] leading-[1.45]",
  1: "text-[13px] leading-[1.5]",
  2: "text-[15.5px] leading-[1.55]",
};

function createEntryForRoute(pathname: string, id: string): TerminalEntry {
  const cmd = routeToCommand(pathname) ?? "menu";
  const parsed = parseCommand(cmd);
  return {
    id,
    command: cmd,
    kind: parsed.entryKind ?? "menu",
    routePath: parsed.routePath ?? pathname,
    slug: parsed.slug,
    fileName: parsed.fileName,
    message: parsed.message,
  };
}

function defaultDownloadCv(cvPath: string, fileName: string) {
  if (typeof document === "undefined") return;
  const link = document.createElement("a");
  link.href = cvPath;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function ConsoleShell({
  initialRoute,
  children,
  audioHooks,
  onDownloadCv = defaultDownloadCv,
  HardwareViewport,
  CrtOverlay,
  BootOverlay,
}: ConsoleShellProps) {
  const resolvedInitialRoute =
    initialRoute ??
    (typeof window !== "undefined" ? window.location.pathname : "/");

  const [power, setPower] = useState<PowerState>("on");
  const [bootPhase, setBootPhase] = useState<BootPhase>("idle");
  const [bootProgress, setBootProgress] = useState(0);
  const [safetyCoverOpen, setSafetyCoverOpen] = useState(false);
  const [signalMode, setSignalMode] = useState<SignalMode>("idle");
  const [printerState, setPrinterState] = useState<PrinterState>("ready");
  const textSize = useSyncExternalStore(
    subscribePreferences,
    readStoredTextSize,
    () => 1 as TextSizeStep,
  );
  const crtTheme = useSyncExternalStore(
    subscribePreferences,
    readStoredCrtTheme,
    () => "default" as CrtTheme,
  );
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isMobileLayout, setIsMobileLayout] = useState(false);

  const [showSsrInitial, setShowSsrInitial] = useState(Boolean(children));
  const [entries, setEntries] = useState<TerminalEntry[]>(() =>
    children
      ? []
      : [createEntryForRoute(resolvedInitialRoute, "entry-initial")],
  );
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyCursor, setHistoryCursor] = useState<number | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [selectedMenuIndex, setSelectedMenuIndex] = useState(0);
  const [selectedPortfolioIndex, setSelectedPortfolioIndex] = useState(0);
  const [activeSubmenu, setActiveSubmenu] = useState<"menu" | "portfolios">(() =>
    resolvedInitialRoute === "/portfolios" ? "portfolios" : "menu",
  );
  const [activeKeys, setActiveKeys] = useState<Record<string, boolean>>({});
  const [recoil, setRecoil] = useState<RecoilImpulse>({
    rx: 0,
    ry: 0,
    tz: 0,
    seq: 0,
  });

  const entryCounterRef = useRef(1);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const entryRefs = useRef<Record<string, HTMLElement | null>>({});
  const timersRef = useRef<number[]>([]);
  const intervalsRef = useRef<number[]>([]);

  const crtRxRaw = useMotionValue(0);
  const crtRyRaw = useMotionValue(0);
  const crtRotateX = useSpring(crtRxRaw, { stiffness: 260, damping: 18 });
  const crtRotateY = useSpring(crtRyRaw, { stiffness: 260, damping: 18 });

  useEffect(() => {
    if (recoil.seq === 0 || reducedMotion) {
      crtRxRaw.set(0);
      crtRyRaw.set(0);
      return;
    }
    crtRxRaw.set(recoil.rx * 0.72);
    crtRyRaw.set(recoil.ry * 0.72);
    const id = window.setTimeout(() => {
      crtRxRaw.set(0);
      crtRyRaw.set(0);
    }, 110);
    return () => window.clearTimeout(id);
  }, [crtRxRaw, crtRyRaw, recoil, reducedMotion]);

  const alertBeaconActive = safetyCoverOpen;

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearScheduled = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    intervalsRef.current.forEach((id) => window.clearInterval(id));
    timersRef.current = [];
    intervalsRef.current = [];
  }, []);

  useEffect(() => clearScheduled, [clearScheduled]);

  // Detect prefers-reduced-motion and viewport breakpoint
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileQuery = window.matchMedia("(max-width: 899px)");

    const update = () => {
      setReducedMotion(motionQuery.matches);
      setIsMobileLayout(mobileQuery.matches);
    };
    update();

    motionQuery.addEventListener?.("change", update);
    mobileQuery.addEventListener?.("change", update);
    return () => {
      motionQuery.removeEventListener?.("change", update);
      mobileQuery.removeEventListener?.("change", update);
    };
  }, []);

  // Auto-scroll CRT Screen when entries append
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [entries.length]);

  const triggerRecoil = useCallback(
    (xNorm: number, yNorm: number, strength = 1) => {
      if (reducedMotion) return;
      setRecoil((prev) => ({
        rx: Number((-yNorm * 5.2 * strength).toFixed(3)),
        ry: Number((xNorm * 6.0 * strength).toFixed(3)),
        tz: Number((-8 * strength).toFixed(3)),
        seq: prev.seq + 1,
      }));
    },
    [reducedMotion],
  );

  const flashSignal = useCallback(
    (mode: SignalMode, durationMs = 700) => {
      setSignalMode(mode);
      scheduleTimeout(() => {
        setSignalMode((current) => (current === mode ? "idle" : current));
      }, durationMs);
    },
    [scheduleTimeout],
  );

  const pulseKey = useCallback(
    (key: KeypadKey) => {
      setActiveKeys((prev) => ({ ...prev, [key]: true }));
      scheduleTimeout(() => {
        setActiveKeys((prev) => ({ ...prev, [key]: false }));
      }, 160);
    },
    [scheduleTimeout],
  );

  const finishBootImmediately = useCallback(() => {
    clearScheduled();
    setBootPhase("done");
    setBootProgress(100);
    setPower("on");
    setSignalMode("idle");
    setSafetyCoverOpen(false);
    setShowSsrInitial(false);
    setEntries([createEntryForRoute("/", `entry-boot-${entryCounterRef.current++}`)]);
    setActiveSubmenu("menu");
    setSelectedMenuIndex(0);
    setInputValue("");
    setHistoryCursor(null);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", "/");
    }
  }, [clearScheduled]);

  const startBootSequence = useCallback(() => {
    clearScheduled();
    setPower("booting");
    setSignalMode("booting");
    setBootPhase("loading");
    setBootProgress(0);
    setSafetyCoverOpen(false);
    audioHooks?.onSwitchToggle?.("booting");

    if (reducedMotion) {
      setBootProgress(100);
      setBootPhase("logo");
      audioHooks?.onBootLogoChime?.();
      scheduleTimeout(() => {
        finishBootImmediately();
      }, 280);
      return;
    }

    let step = 0;
    const intervalId = window.setInterval(() => {
      step += 1;
      const pct = Math.min(100, step * 20);
      setBootProgress(pct);
      if (pct >= 100) {
        window.clearInterval(intervalId);
        intervalsRef.current = intervalsRef.current.filter((id) => id !== intervalId);
        setBootPhase("liftoff");
        scheduleTimeout(() => {
          setBootPhase("logo");
          audioHooks?.onBootLogoChime?.();
        }, 650);
        scheduleTimeout(() => {
          finishBootImmediately();
        }, 1650);
      }
    }, 120);
    intervalsRef.current.push(intervalId);
  }, [audioHooks, clearScheduled, finishBootImmediately, reducedMotion, scheduleTimeout]);

  const triggerPrinter = useCallback(() => {
    if (power !== "on") return;
    if (printerState !== "ready") return;

    triggerRecoil(0.76, 0.78, 0.9);
    audioHooks?.onPrinterFeed?.();
    onDownloadCv(PROFILE.cvPath, PROFILE.cvFileName);

    setPrinterState("printing");
    setSignalMode("printing");

    scheduleTimeout(() => {
      setPrinterState("printed");
      setSignalMode("printed");
    }, 1200);

    scheduleTimeout(() => {
      setPrinterState("dropping");
      audioHooks?.onPrinterDrop?.();
      setSignalMode("idle");
    }, 2050);

    scheduleTimeout(() => {
      setPrinterState("ready");
    }, 2650);
  }, [audioHooks, onDownloadCv, power, printerState, scheduleTimeout, triggerRecoil]);

  const executeCommand = useCallback(
    (rawCommand: string, options?: { syncUrl?: boolean; recordHistory?: boolean }) => {
      if (power !== "on") return;
      const trimmed = rawCommand.trim();
      const parsed = parseCommand(trimmed);
      const syncUrl = options?.syncUrl ?? true;
      const recordHistory = options?.recordHistory ?? true;

      if (trimmed && recordHistory) {
        setCommandHistory((prev) => [...prev, trimmed]);
      }
      setHistoryCursor(null);
      setInputValue("");

      if (parsed.action === "clear") {
        setShowSsrInitial(false);
        setEntries([]);
        setActiveSubmenu("menu");
        setSelectedMenuIndex(0);
        flashSignal("navigating", 420);
        if (syncUrl && typeof window !== "undefined") {
          window.history.pushState(null, "", "/");
        }
        return;
      }

      if (parsed.action === "reboot") {
        startBootSequence();
        return;
      }

      if (parsed.action === "theme" && parsed.theme) {
        writeStoredCrtTheme(parsed.theme);
      }

      if (parsed.action === "print-cv") {
        triggerPrinter();
      }

      const id = `entry-${entryCounterRef.current++}`;
      const newEntry: TerminalEntry = {
        id,
        command: trimmed || "menu",
        kind: parsed.entryKind ?? "menu",
        routePath: parsed.routePath,
        slug: parsed.slug,
        fileName: parsed.fileName,
        message: parsed.message,
        theme: parsed.theme,
      };

      setEntries((prev) => [...prev, newEntry]);

      if (parsed.entryKind === "portfolios") {
        setActiveSubmenu("portfolios");
        setSelectedPortfolioIndex(0);
      } else if (parsed.entryKind === "menu") {
        setActiveSubmenu("menu");
      }

      if (parsed.isError) {
        audioHooks?.onError?.();
        flashSignal("error", 950);
      } else if (parsed.action !== "print-cv") {
        flashSignal("navigating", 500);
      }

      if (syncUrl && parsed.routePath && typeof window !== "undefined") {
        if (window.location.pathname !== parsed.routePath) {
          window.history.pushState({ consoleRoute: parsed.routePath }, "", parsed.routePath);
        }
      }
    },
    [audioHooks, flashSignal, power, startBootSequence, triggerPrinter],
  );

  // Sync browser Back / Forward (popstate)
  useEffect(() => {
    const handlePopState = () => {
      if (power !== "on") return;
      const targetPath = window.location.pathname || "/";
      const existing = [...entries].reverse().find((item) => item.routePath === targetPath);
      if (existing) {
        const node = entryRefs.current[existing.id];
        if (node && typeof node.scrollIntoView === "function") {
          node.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
        }
        return;
      }
      const cmd = routeToCommand(targetPath);
      if (cmd) {
        executeCommand(cmd, { syncUrl: false, recordHistory: false });
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [entries, executeCommand, power, reducedMotion]);

  const handleToggleSafetyCover = useCallback(() => {
    triggerRecoil(0.84, -0.74, 0.85);
    setSafetyCoverOpen((prev) => {
      const next = !prev;
      audioHooks?.onSafetyCoverToggle?.(next);
      return next;
    });
  }, [audioHooks, triggerRecoil]);

  const handleTogglePowerSwitch = useCallback(() => {
    triggerRecoil(0.84, -0.62, 1.05);
    if (!safetyCoverOpen) {
      return;
    }

    if (power === "on") {
      clearScheduled();
      setPower("powering-off");
      audioHooks?.onSwitchToggle?.("powering-off");
      scheduleTimeout(() => {
        setPower("off");
        setSignalMode("off");
        setPrinterState("ready");
      }, reducedMotion ? 120 : 420);
      scheduleTimeout(() => {
        setSafetyCoverOpen(false);
        audioHooks?.onSafetyCoverToggle?.(false);
      }, reducedMotion ? 260 : 900);
      return;
    }

    if (power === "off") {
      startBootSequence();
    }
  }, [
    audioHooks,
    clearScheduled,
    power,
    reducedMotion,
    safetyCoverOpen,
    scheduleTimeout,
    startBootSequence,
    triggerRecoil,
  ]);

  const handleStepTextSize = useCallback(
    (delta: -1 | 1) => {
      triggerRecoil(-0.92, -0.15, 0.72);
      const current = readStoredTextSize();
      const next = Math.max(0, Math.min(2, current + delta)) as TextSizeStep;
      writeStoredTextSize(next);
    },
    [triggerRecoil],
  );

  const handleSocialAction = useCallback(
    (channel: "github" | "linkedin" | "email") => {
      const xMap = { github: 0.42, linkedin: 0.64, email: 0.85 };
      triggerRecoil(xMap[channel], 0.54, 0.82);
      audioHooks?.onKeypress?.(`social:${channel}`);
      if (power === "on") {
        flashSignal("navigating", 500);
      }
    },
    [audioHooks, flashSignal, power, triggerRecoil],
  );

  const handleMoveSelection = useCallback(
    (delta: -1 | 1) => {
      if (activeSubmenu === "portfolios") {
        setSelectedPortfolioIndex(
          (prev) => (prev + delta + PORTFOLIOS.length) % PORTFOLIOS.length,
        );
      } else {
        setSelectedMenuIndex(
          (prev) => (prev + delta + MENU_ITEMS.length) % MENU_ITEMS.length,
        );
      }
    },
    [activeSubmenu],
  );

  const handleCancelOrRefocusMenu = useCallback(() => {
    if (inputValue.length > 0) {
      setInputValue("");
      setHistoryCursor(null);
      return;
    }
    setActiveSubmenu("menu");
    setSelectedMenuIndex(0);
  }, [inputValue]);

  const handleConfirmCurrent = useCallback(() => {
    if (inputValue.trim().length > 0) {
      executeCommand(inputValue);
      return;
    }
    if (activeSubmenu === "portfolios") {
      const chosen = PORTFOLIOS[selectedPortfolioIndex];
      if (chosen) {
        executeCommand(`portfolios ${chosen.slug}`);
      }
      return;
    }
    const item = MENU_ITEMS[selectedMenuIndex];
    if (item) {
      executeCommand(item.command);
    }
  }, [activeSubmenu, executeCommand, inputValue, selectedMenuIndex, selectedPortfolioIndex]);

  const handlePressKeypad = useCallback(
    (key: KeypadKey) => {
      const impulse = KEYPAD_IMPULSE[key];
      triggerRecoil(impulse.x, impulse.y, 0.9);
      pulseKey(key);
      audioHooks?.onKeypress?.(key);

      if (power === "booting") {
        if (key === "Esc" || key === "Enter") {
          finishBootImmediately();
        }
        return;
      }

      if (power !== "on") return;

      switch (key) {
        case "Up":
        case "Left":
          flashSignal("typing", 350);
          handleMoveSelection(-1);
          break;
        case "Down":
        case "Right":
          flashSignal("typing", 350);
          handleMoveSelection(1);
          break;
        case "Enter":
          handleConfirmCurrent();
          break;
        case "Clear":
          executeCommand("clear");
          break;
        case "Esc":
          flashSignal("typing", 300);
          handleCancelOrRefocusMenu();
          break;
      }
    },
    [
      audioHooks,
      executeCommand,
      finishBootImmediately,
      flashSignal,
      handleCancelOrRefocusMenu,
      handleConfirmCurrent,
      handleMoveSelection,
      power,
      pulseKey,
      triggerRecoil,
    ],
  );

  // Global physical keyboard mirroring onto Navigation Keypad + Ctrl+L + Boot skip
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (power === "booting") {
        if (event.key === "Escape" || event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          finishBootImmediately();
        }
        return;
      }

      if (power !== "on") return;

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "l") {
        event.preventDefault();
        pulseKey("Clear");
        triggerRecoil(KEYPAD_IMPULSE.Clear.x, KEYPAD_IMPULSE.Clear.y, 0.8);
        audioHooks?.onKeypress?.("Clear");
        executeCommand("clear");
        return;
      }

      const keyMap: Record<string, KeypadKey | undefined> = {
        Escape: "Esc",
        ArrowUp: "Up",
        ArrowDown: "Down",
        ArrowLeft: "Left",
        ArrowRight: "Right",
        Enter: "Enter",
      };
      const mapped = keyMap[event.key];
      if (mapped) {
        pulseKey(mapped);
        const impulse = KEYPAD_IMPULSE[mapped];
        triggerRecoil(impulse.x, impulse.y, 0.55);
        audioHooks?.onKeypress?.(mapped);
      }

      // If focus is NOT inside the input, still allow Esc to refocus/cancel
      if (event.key === "Escape" && document.activeElement !== inputRef.current) {
        handleCancelOrRefocusMenu();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    audioHooks,
    executeCommand,
    finishBootImmediately,
    handleCancelOrRefocusMenu,
    power,
    pulseKey,
    triggerRecoil,
  ]);

  const handlePromptKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (power !== "on") {
      event.preventDefault();
      return;
    }

    if (event.key === "Tab") {
      event.preventDefault();
      const completed = autocompleteCommand(inputValue);
      if (completed !== inputValue) {
        setInputValue(completed);
        flashSignal("typing", 350);
      }
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      handleCancelOrRefocusMenu();
      return;
    }

    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const direction = event.key === "ArrowUp" ? -1 : 1;

      // Precedence rule from spec:
      // Empty prompt (and not actively browsing history) -> move interactive menu/picker selection
      // Non-empty prompt or active history cursor -> cycle command history
      const browsingHistory = inputValue.length > 0 || historyCursor !== null;
      if (!browsingHistory) {
        handleMoveSelection(direction);
        return;
      }

      if (commandHistory.length === 0) return;

      if (direction === -1) {
        const nextCursor =
          historyCursor === null
            ? commandHistory.length - 1
            : Math.max(0, historyCursor - 1);
        setHistoryCursor(nextCursor);
        setInputValue(commandHistory[nextCursor]);
      } else {
        if (historyCursor === null) return;
        const nextCursor = historyCursor + 1;
        if (nextCursor >= commandHistory.length) {
          setHistoryCursor(null);
          setInputValue("");
        } else {
          setHistoryCursor(nextCursor);
          setInputValue(commandHistory[nextCursor]);
        }
      }
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (power !== "on") return;
    handleConfirmCurrent();
  };

  const viewportProps: ConsoleViewportProps = useMemo(
    () => ({
      power,
      bootPhase,
      safetyCoverOpen,
      alertBeaconActive,
      signalMode,
      printerState,
      textSize,
      activeKeys,
      recoil,
      reducedMotion,
      isMobileLayout,
      onToggleSafetyCover: handleToggleSafetyCover,
      onTogglePowerSwitch: handleTogglePowerSwitch,
      onPressKeypad: handlePressKeypad,
      onTriggerPrinter: triggerPrinter,
      onStepTextSize: handleStepTextSize,
      onSocialAction: handleSocialAction,
    }),
    [
      activeKeys,
      alertBeaconActive,
      bootPhase,
      handlePressKeypad,
      handleSocialAction,
      handleStepTextSize,
      handleTogglePowerSwitch,
      handleToggleSafetyCover,
      isMobileLayout,
      power,
      printerState,
      recoil,
      reducedMotion,
      safetyCoverOpen,
      signalMode,
      textSize,
      triggerPrinter,
    ],
  );

  const printerLabel =
    printerState === "printing"
      ? "PRINTING"
      : printerState === "printed"
        ? "PRINTED"
        : "READY";

  const consoleContextValue = useMemo(
    () => ({
      selectedMenuIndex,
      selectedPortfolioIndex,
      executeCommand: (cmd: string) => executeCommand(cmd),
    }),
    [executeCommand, selectedMenuIndex, selectedPortfolioIndex],
  );

  return (
    <ConsoleContext.Provider value={consoleContextValue}>
    <div
      data-console-root="true"
      data-power={power}
      data-crt-theme={crtTheme}
      data-text-size={textSize}
      data-alert-beacon={alertBeaconActive ? "active" : "inactive"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      data-recoil-seq={recoil.seq}
      data-recoil-rx={recoil.rx}
      data-recoil-ry={recoil.ry}
      className={`console-theme-${crtTheme} relative flex min-h-screen w-full flex-col items-center justify-center bg-[#090a0c] px-3 py-5 text-zinc-100 sm:px-6`}
    >
      {/* Main Hardware Stage */}
      <div
        style={{ perspective: "1400px" }}
        className={`relative w-full overflow-hidden rounded-[28px] border border-zinc-800/80 bg-[radial-gradient(circle_at_50%_30%,#1a1d22_0%,#0b0c0f_78%)] shadow-[0_32px_90px_rgba(0,0,0,0.75)] ${
          isMobileLayout ? "max-w-[430px] aspect-[9/16]" : "max-w-[1160px] aspect-[16/10]"
        }`}
      >
        {/* Procedural 3D R3F Hardware Scene Adapter */}
        {HardwareViewport ? <HardwareViewport state={viewportProps} /> : null}

        {/* Recessed Semantic DOM CRT Screen aligned inside the 3D Console bezel */}
        <motion.main
          aria-label="CRT Screen"
          style={reducedMotion ? undefined : { rotateX: crtRotateX, rotateY: crtRotateY }}
          className={`crt-screen-frame absolute z-10 flex flex-col overflow-hidden rounded-[14px] border border-zinc-800/90 bg-[var(--crt-bg)] font-mono text-[var(--crt-fg)] shadow-[inset_0_0_28px_rgba(0,0,0,0.9)] ${
            isMobileLayout
              ? "left-[8%] top-[20.5%] h-[36.5%] w-[84%]"
              : "left-[13.55%] top-[19.44%] h-[61.12%] w-[44.5%]"
          } ${TEXT_SIZE_CLASSES[textSize]}`}
          onClick={() => {
            if (power === "on" && !isMobileLayout) {
              inputRef.current?.focus();
            }
          }}
        >
          {/* Power-off / collapsing beam layer */}
          {power === "off" ? (
            <div
              data-testid="crt-powered-off"
              className="flex h-full w-full items-center justify-center bg-[#030405] text-xs tracking-widest text-zinc-700"
            >
              <span className="sr-only">Console powered off</span>
            </div>
          ) : power === "powering-off" ? (
            <div
              data-testid="crt-powering-off"
              className="flex h-full w-full items-center justify-center bg-[#030405]"
            >
              <div className="crt-collapse-beam h-[2px] w-4/5 bg-emerald-200/90 shadow-[0_0_18px_rgba(167,243,208,0.9)]" />
            </div>
          ) : power === "booting" ? (
            BootOverlay ? (
              <BootOverlay
                power={power}
                bootPhase={bootPhase}
                bootProgress={bootProgress}
                reducedMotion={reducedMotion}
                onSkip={finishBootImmediately}
              />
            ) : (
              <div
                data-testid="boot-sequence"
                data-boot-phase={bootPhase}
                className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#050809] p-4 text-center"
              >
                <p className="font-mono text-xs tracking-widest text-[var(--crt-accent)]">
                  BOOT SEQUENCE · {bootPhase.toUpperCase()} ({bootProgress}%)
                </p>
                {bootPhase === "logo" ? (
                  <p className="text-xl font-bold text-[var(--crt-heading)]">/Default</p>
                ) : null}
                <button
                  type="button"
                  onClick={finishBootImmediately}
                  className="border border-[var(--crt-border)] px-2 py-0.5 text-[11px] opacity-75 hover:opacity-100"
                >
                  Skip Boot Sequence
                </button>
              </div>
            )
          ) : (
            <>
              {/* Scrollable Append-Only Terminal History */}
              <div
                ref={scrollRef}
                role="log"
                aria-label="Terminal History"
                aria-live="polite"
                aria-relevant="additions"
                className="flex-1 space-y-4 overflow-y-auto p-3.5 sm:p-4"
              >
                {showSsrInitial && children ? (
                  <div data-ssr-initial-entry="true">{children}</div>
                ) : null}

                {entries.map((entry) => (
                  <article
                    key={entry.id}
                    ref={(node) => {
                      entryRefs.current[entry.id] = node;
                    }}
                    className="space-y-2"
                  >
                    <div className="flex items-center gap-1.5 text-[0.82em] opacity-75">
                      <span className="text-[var(--crt-accent)]">root@default.co:~$</span>
                      <span className="text-[var(--crt-heading)]">{entry.command}</span>
                    </div>
                    <TerminalEntryOutput
                      entry={entry}
                      selectedMenuIndex={selectedMenuIndex}
                      selectedPortfolioIndex={selectedPortfolioIndex}
                      onSelectCommand={(cmd) => executeCommand(cmd)}
                      onInspectSlug={(slug) => executeCommand(`portfolios ${slug}`)}
                      onBackToPortfolios={() => executeCommand("portfolios")}
                    />
                  </article>
                ))}
              </div>

              {/* Bash Command Prompt */}
              <form
                onSubmit={handleFormSubmit}
                className="flex items-center gap-1.5 border-t border-[var(--crt-border)] bg-black/45 px-3.5 py-2"
              >
                <label
                  htmlFor="console-command-input"
                  className="shrink-0 text-[0.85em] font-semibold text-[var(--crt-accent)]"
                >
                  root@default.co:~$
                </label>
                <input
                  id="console-command-input"
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  disabled={power !== "on"}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-label="Command prompt"
                  placeholder="type a command or press Tab..."
                  onChange={(e) => {
                    setInputValue(e.target.value);
                    setHistoryCursor(null);
                    flashSignal("typing", 350);
                  }}
                  onKeyDown={handlePromptKeyDown}
                  className="w-full bg-transparent text-[var(--crt-heading)] placeholder:text-zinc-500 focus:outline-none"
                />
              </form>
            </>
          )}

          {/* WebGL2 / CSS CRT Glass Shader Overlay */}
          {CrtOverlay ? (
            <CrtOverlay
              power={power}
              alertActive={alertBeaconActive}
              theme={crtTheme}
              reducedMotion={reducedMotion}
            />
          ) : null}
        </motion.main>
      </div>

      {/* Accessible Hardware Control Bar (mirrors 3D Console modules for keyboard, screen-reader, and non-WebGL accessibility) */}
      <nav
        aria-label="Console Hardware Controls"
        className="mt-4 flex w-full max-w-[1160px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800/80 bg-zinc-950/90 px-3.5 py-2.5 text-xs text-zinc-300"
      >
        {/* Signal Monitor live status */}
        <div
          aria-label={`Signal Monitor (${signalMode})`}
          data-signal-mode={signalMode}
          className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-black/60 px-2.5 py-1.5 font-mono text-[11px]"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              signalMode === "off"
                ? "bg-zinc-700"
                : signalMode === "error"
                  ? "bg-red-500"
                  : signalMode === "printing"
                    ? "bg-amber-400"
                    : signalMode === "printed"
                      ? "bg-emerald-400"
                      : "bg-rose-500"
            }`}
          />
          <span className="uppercase tracking-wider text-zinc-400">
            SIGNAL: <strong className="text-zinc-100">{signalMode}</strong>
          </span>
        </div>

        {/* Text-Size Wheel */}
        <div className="flex items-center gap-1" role="group" aria-label="Text-Size Wheel">
          <button
            type="button"
            aria-label="Decrease text size (A-)"
            disabled={textSize === 0}
            onClick={() => handleStepTextSize(-1)}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono hover:border-zinc-500 disabled:opacity-40"
          >
            A-
          </button>
          <span className="px-1 font-mono text-[11px] text-zinc-400">
            {textSize === 0 ? "SM" : textSize === 1 ? "MD" : "LG"}
          </span>
          <button
            type="button"
            aria-label="Increase text size (A+)"
            disabled={textSize === 2}
            onClick={() => handleStepTextSize(1)}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono hover:border-zinc-500 disabled:opacity-40"
          >
            A+
          </button>
        </div>

        {/* Navigation Keypad */}
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Navigation Keypad">
          {(["Esc", "Up", "Clear", "Left", "Down", "Right", "Enter"] as const).map(
            (key) => {
              const pressed = Boolean(activeKeys[key]);
              const display: Record<KeypadKey, string> = {
                Esc: "Esc",
                Up: "↑",
                Clear: "Clear",
                Left: "←",
                Down: "↓",
                Right: "→",
                Enter: "Enter",
              };
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={`Navigation Keypad ${key}`}
                  aria-pressed={pressed}
                  data-keypad-key={key}
                  onClick={() => handlePressKeypad(key)}
                  className={`rounded border px-2 py-1 font-mono text-[11px] transition-colors ${
                    pressed
                      ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                      : "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-500"
                  }`}
                >
                  {display[key]}
                </button>
              );
            },
          )}
        </div>

        {/* Social Deck */}
        <div className="flex items-center gap-1.5" role="group" aria-label="Social Deck">
          <a
            href={CONTACT.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Social Deck GitHub"
            onClick={() => handleSocialAction("github")}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 hover:border-zinc-500"
          >
            GitHub
          </a>
          <a
            href={CONTACT.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Social Deck LinkedIn"
            onClick={() => handleSocialAction("linkedin")}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 hover:border-zinc-500"
          >
            LinkedIn
          </a>
          <a
            href={`mailto:${CONTACT.email}`}
            aria-label="Social Deck Email"
            onClick={() => handleSocialAction("email")}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 hover:border-zinc-500"
          >
            Email
          </a>
        </div>

        {/* Thermal Printer */}
        <div
          className="flex items-center gap-2"
          role="group"
          aria-label="Thermal Printer"
          data-printer-state={printerState}
        >
          <span
            aria-label={`Thermal Printer status ${printerLabel}`}
            className={`font-mono text-[10px] font-semibold ${
              printerState === "printing"
                ? "text-amber-400"
                : printerState === "printed"
                  ? "text-emerald-400"
                  : "text-emerald-300/80"
            }`}
          >
            ● {printerLabel}
          </span>
          <button
            type="button"
            aria-label="Download PDF CV"
            disabled={power !== "on" || printerState !== "ready"}
            onClick={triggerPrinter}
            className="rounded border border-emerald-700/80 bg-emerald-950/70 px-2.5 py-1 font-mono text-[11px] text-emerald-200 hover:bg-emerald-900/70 disabled:opacity-50"
          >
            Download PDF
          </button>
        </div>

        {/* Safety Cover + Power Switch + Alert Beacon */}
        <div className="flex items-center gap-1.5" role="group" aria-label="Power Controls">
          <button
            type="button"
            aria-label="Toggle Safety Cover"
            aria-expanded={safetyCoverOpen}
            onClick={handleToggleSafetyCover}
            className={`rounded border px-2 py-1 font-mono text-[11px] ${
              safetyCoverOpen
                ? "border-red-500 bg-red-950/70 text-red-200"
                : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
            }`}
          >
            {safetyCoverOpen ? "Cover OPEN" : "Safety Cover"}
          </button>
          <button
            type="button"
            aria-label="Toggle Power Switch"
            aria-pressed={power === "on"}
            onClick={handleTogglePowerSwitch}
            className="rounded border border-red-800/80 bg-red-950/60 px-2.5 py-1 font-mono text-[11px] text-red-200 hover:bg-red-900/60"
          >
            Power {power === "off" ? "OFF" : "ON"}
          </button>
        </div>
      </nav>
    </div>
    </ConsoleContext.Provider>
  );
}
