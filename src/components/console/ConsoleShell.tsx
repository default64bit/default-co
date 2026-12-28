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
  INITIAL_RECOIL,
  createEntryForRoute,
  createRecoilImpulse,
  cycleTextSize,
  getPrinterStatusLabel,
  getSignalDotClass,
  getSocialLinkConfig,
  routePathOfEntry,
  stepTextSize,
  submenuForEntryKind,
  submenuForRoute,
} from "@/lib/console/controller";
import {
  readStoredCrtTheme,
  readStoredTextSize,
  subscribePreferences,
  writeStoredCrtTheme,
  writeStoredTextSize,
} from "@/lib/console/preferences";
import {
  KEYPAD_GLYPH,
  KEYPAD_IMPULSE,
  KEYPAD_KEYS,
  MENU_ITEMS,
  type ActiveKeypadMap,
  type ActiveSubmenu,
  type BootPhase,
  type ConsoleAudioHooks,
  type CrtTheme,
  type KeypadKey,
  type PowerState,
  type PrinterState,
  type RecoilImpulse,
  type SignalMode,
  type SocialChannel,
  type TerminalEntry,
  type TextSizeStep,
} from "@/lib/console/types";
import { useHasWebGL } from "@/lib/webgl";
import { BootSequenceOverlay } from "./BootSequenceOverlay";
import { ConsoleContext } from "./ConsoleContext";
import { CommandPromptLine, TerminalEntryOutput } from "./TerminalViews";

export interface ConsoleHardwareState {
  power: PowerState;
  bootPhase: BootPhase;
  safetyCoverOpen: boolean;
  alertBeaconActive: boolean;
  signalMode: SignalMode;
  printerState: PrinterState;
  textSize: TextSizeStep;
  activeKeys: ActiveKeypadMap;
  recoil: RecoilImpulse;
  reducedMotion: boolean;
  isMobileLayout: boolean;
  onToggleSafetyCover: () => void;
  onTogglePowerSwitch: () => void;
  onPressKeypad: (key: KeypadKey) => void;
  onTriggerPrinter: () => void;
  onStepTextSize: (delta: -1 | 1) => void;
  onCycleTextSize: () => void;
  onSocialAction: (channel: SocialChannel) => void;
}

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
  HardwareViewport?: ComponentType<{ state: ConsoleHardwareState }>;
  /** Optional CRT glass overlay component. */
  CrtOverlay?: ComponentType<{
    power: PowerState;
    alertActive: boolean;
    theme: CrtTheme;
    reducedMotion: boolean;
  }>;
}

const TEXT_SIZE_CLASSES: Record<TextSizeStep, string> = {
  0: "text-[11px] leading-[1.45]",
  1: "text-[13px] leading-[1.5]",
  2: "text-[15.5px] leading-[1.55]",
};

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
}: ConsoleShellProps) {
  const resolvedInitialRoute =
    initialRoute ??
    (typeof window !== "undefined" ? window.location.pathname : "/");
  const initialRouteRef = useRef(resolvedInitialRoute.replace(/\/+$/, "") || "/");

  const [power, setPower] = useState<PowerState>("on");
  const [bootPhase, setBootPhase] = useState<BootPhase>("idle");
  const [bootProgress, setBootProgress] = useState(0);
  const [justBootedSeq, setJustBootedSeq] = useState(0);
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
  const hasWebGL = useHasWebGL();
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
  const [activeSubmenu, setActiveSubmenu] = useState<ActiveSubmenu>(() =>
    submenuForRoute(resolvedInitialRoute),
  );
  const [activeKeys, setActiveKeys] = useState<ActiveKeypadMap>({});
  const [recoil, setRecoil] = useState<RecoilImpulse>(INITIAL_RECOIL);

  const entryCounterRef = useRef(1);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const ssrEntryRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const entryRefs = useRef<Record<string, HTMLElement | null>>({});
  const timersRef = useRef<number[]>([]);
  const intervalsRef = useRef<number[]>([]);
  const printerStateRef = useRef<PrinterState>(printerState);
  const safetyCoverOpenRef = useRef(safetyCoverOpen);

  useEffect(() => {
    printerStateRef.current = printerState;
  }, [printerState]);

  useEffect(() => {
    safetyCoverOpenRef.current = safetyCoverOpen;
  }, [safetyCoverOpen]);

  const crtPitchRaw = useMotionValue(0);
  const crtYawRaw = useMotionValue(0);
  const crtRotateX = useSpring(crtPitchRaw, { stiffness: 260, damping: 18 });
  const crtRotateY = useSpring(crtYawRaw, { stiffness: 260, damping: 18 });

  useEffect(() => {
    if (recoil.sequence === 0 || reducedMotion) {
      crtPitchRaw.set(0);
      crtYawRaw.set(0);
      return;
    }
    crtPitchRaw.set(recoil.pitchDeg * 0.72);
    crtYawRaw.set(recoil.yawDeg * 0.72);
    const id = window.setTimeout(() => {
      crtPitchRaw.set(0);
      crtYawRaw.set(0);
    }, 110);
    return () => window.clearTimeout(id);
  }, [crtPitchRaw, crtYawRaw, recoil, reducedMotion]);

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

  const scrollCrtByPage = useCallback(
    (direction: -1 | 1) => {
      const el = scrollRef.current;
      if (!el) return;
      const step = Math.max(120, Math.round(el.clientHeight * 0.8));
      const nextTop = Math.max(0, el.scrollTop + direction * step);
      if (typeof el.scrollTo === "function") {
        el.scrollTo({
          top: nextTop,
          behavior: reducedMotion ? "auto" : "smooth",
        });
      } else {
        el.scrollTop = nextTop;
      }
    },
    [reducedMotion],
  );

  const triggerRecoil = useCallback(
    (xNorm: number, yNorm: number, strength = 1) => {
      if (reducedMotion) return;
      setRecoil((prev) => createRecoilImpulse(prev, xNorm, yNorm, strength));
    },
    [reducedMotion],
  );

  const flashSignal = useCallback(
    (mode: SignalMode, durationMs = 700) => {
      // Never overwrite the Signal Monitor progress bar while CV is printing
      if (printerStateRef.current === "printing" && mode !== "off" && mode !== "booting") {
        return;
      }
      setSignalMode(mode);
      scheduleTimeout(() => {
        setSignalMode((current) => {
          if (printerStateRef.current === "printing") return "printing";
          return current === mode ? "idle" : current;
        });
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
    setBootPhase("idle");
    setBootProgress(100);
    setPower("on");
    setJustBootedSeq((n) => n + 1);
    setSignalMode("idle");
    if (safetyCoverOpenRef.current) {
      setSafetyCoverOpen(false);
      audioHooks?.onSafetyCoverToggle?.(false);
    }
    setShowSsrInitial(false);
    setEntries([createEntryForRoute("/", `entry-boot-${entryCounterRef.current++}`)]);
    setActiveSubmenu("menu");
    setSelectedMenuIndex(0);
    setInputValue("");
    setHistoryCursor(null);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", "/");
    }
  }, [audioHooks, clearScheduled]);

  const startBootSequence = useCallback(() => {
    clearScheduled();
    setPower("booting");
    setSignalMode("booting");
    setBootPhase("loading");
    setBootProgress(0);
    if (safetyCoverOpenRef.current) {
      setSafetyCoverOpen(false);
      audioHooks?.onSafetyCoverToggle?.(false);
    }
    audioHooks?.onSwitchToggle?.("booting");

    if (reducedMotion) {
      setBootProgress(100);
      setBootPhase("logo");
      audioHooks?.onBootLogoChime?.();
      scheduleTimeout(() => {
        setBootPhase("done");
      }, 220);
      scheduleTimeout(() => {
        finishBootImmediately();
      }, 320);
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
          setBootPhase("done");
        }, 1450);
        scheduleTimeout(() => {
          finishBootImmediately();
        }, 1780);
      }
    }, 120);
    intervalsRef.current.push(intervalId);
  }, [audioHooks, clearScheduled, finishBootImmediately, reducedMotion, scheduleTimeout]);

  const triggerPrinter = useCallback((): boolean => {
    if (power !== "on") return false;
    if (printerStateRef.current !== "ready") return false;

    triggerRecoil(0.76, 0.78, 0.9);
    audioHooks?.onPrinterFeed?.();
    onDownloadCv(PROFILE.cvPath, PROFILE.cvFileName);

    printerStateRef.current = "printing";
    setPrinterState("printing");
    setSignalMode("printing");

    scheduleTimeout(() => {
      printerStateRef.current = "printed";
      setPrinterState("printed");
      setSignalMode("printed");
    }, 1200);

    scheduleTimeout(() => {
      printerStateRef.current = "dropping";
      setPrinterState("dropping");
      audioHooks?.onPrinterDrop?.();
      setSignalMode("idle");
    }, 2050);

    scheduleTimeout(() => {
      printerStateRef.current = "ready";
      setPrinterState("ready");
    }, 2650);

    return true;
  }, [audioHooks, onDownloadCv, power, scheduleTimeout, triggerRecoil]);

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
        setActiveSubmenu(null);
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

      if (parsed.action === "print-cv") {
        // Ignore duplicate CV triggers while Thermal Printer is busy
        const started = triggerPrinter();
        if (!started) return;
      }

      if (parsed.action === "theme") {
        writeStoredCrtTheme(parsed.theme);
      }

      const id = `entry-${entryCounterRef.current++}`;
      const newEntry: TerminalEntry = {
        id,
        command: trimmed || "menu",
        ...parsed.payload,
      };

      setEntries((prev) => [...prev, newEntry]);
      setActiveSubmenu(submenuForEntryKind(parsed.payload.kind));
      if (parsed.payload.kind === "portfolios") {
        setSelectedPortfolioIndex(0);
      }

      if (parsed.action === "append" && parsed.isError) {
        audioHooks?.onError?.();
        flashSignal("error", 950);
      } else if (parsed.action !== "print-cv") {
        flashSignal("navigating", 500);
      }

      const nextRoute = routePathOfEntry(newEntry);
      if (syncUrl && nextRoute && typeof window !== "undefined") {
        if (window.location.pathname !== nextRoute) {
          window.history.pushState({ consoleRoute: nextRoute }, "", nextRoute);
        }
      }
    },
    [audioHooks, flashSignal, power, startBootSequence, triggerPrinter],
  );

  // Sync browser Back / Forward (popstate) — scrolls to matching entry (including initial SSR entry) or appends if cleared
  useEffect(() => {
    const handlePopState = () => {
      if (power !== "on") return;
      const targetPath = (window.location.pathname || "/").replace(/\/+$/, "") || "/";

      const existing = [...entries]
        .reverse()
        .find((item) => routePathOfEntry(item) === targetPath);
      if (existing) {
        const node = entryRefs.current[existing.id];
        if (node && typeof node.scrollIntoView === "function") {
          node.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
        }
        setActiveSubmenu(submenuForRoute(targetPath));
        return;
      }

      if (showSsrInitial && initialRouteRef.current === targetPath) {
        const node = ssrEntryRef.current;
        if (node && typeof node.scrollIntoView === "function") {
          node.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
        }
        setActiveSubmenu(submenuForRoute(targetPath));
        return;
      }

      const cmd = routeToCommand(targetPath);
      if (cmd) {
        executeCommand(cmd, { syncUrl: false, recordHistory: false });
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [entries, executeCommand, power, reducedMotion, showSsrInitial]);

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
        printerStateRef.current = "ready";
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
      const next = stepTextSize(readStoredTextSize(), delta);
      writeStoredTextSize(next);
    },
    [triggerRecoil],
  );

  const handleCycleTextSize = useCallback(() => {
    triggerRecoil(-0.92, -0.15, 0.72);
    const next = cycleTextSize(readStoredTextSize());
    writeStoredTextSize(next);
  }, [triggerRecoil]);

  const handleSocialAction = useCallback(
    (channel: SocialChannel, openFrom3d = false) => {
      const config = getSocialLinkConfig(channel);
      triggerRecoil(config.impulseX, 0.54, 0.82);
      audioHooks?.onKeypress?.(`social:${channel}`);
      if (power === "on") {
        flashSignal("navigating", 500);
      }
      if (openFrom3d && typeof window !== "undefined") {
        if (config.external) {
          window.open(config.href, "_blank", "noopener,noreferrer");
        } else {
          window.location.href = config.href;
        }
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
      } else if (activeSubmenu === "menu") {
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
    // If no menu is currently visible in Terminal History, append a fresh quick menu
    const hasMenuVisible =
      (showSsrInitial && initialRouteRef.current === "/") ||
      entries.some((entry) => entry.kind === "menu");
    if (!hasMenuVisible) {
      executeCommand("menu", { syncUrl: false, recordHistory: false });
    }
  }, [entries, executeCommand, inputValue, showSsrInitial]);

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
    if (activeSubmenu === "menu") {
      const item = MENU_ITEMS[selectedMenuIndex];
      if (item) {
        executeCommand(item.command);
      }
    }
  }, [activeSubmenu, executeCommand, inputValue, selectedMenuIndex, selectedPortfolioIndex]);

  const handlePressKeypad = useCallback(
    (key: KeypadKey) => {
      const impulse = KEYPAD_IMPULSE[key];
      triggerRecoil(impulse.x, impulse.y, 0.9);
      audioHooks?.onKeypress?.(key);

      if (power === "booting") {
        pulseKey(key);
        if (key === "Esc" || key === "Enter") {
          finishBootImmediately();
        }
        return;
      }

      // While powered OFF / powering-off, keep key backlights dim and ignore terminal inputs
      if (power !== "on") return;

      pulseKey(key);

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

  // Global physical keyboard mirroring onto Navigation Keypad + Ctrl+L + PageUp/PageDown + Boot skip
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

      if (event.key === "PageUp") {
        event.preventDefault();
        scrollCrtByPage(-1);
        return;
      }
      if (event.key === "PageDown") {
        event.preventDefault();
        scrollCrtByPage(1);
        return;
      }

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

      const activeTag = document.activeElement?.tagName;
      const inInteractiveControl =
        activeTag === "INPUT" ||
        activeTag === "TEXTAREA" ||
        activeTag === "BUTTON" ||
        activeTag === "A";

      if (!inInteractiveControl) {
        if (event.key === "ArrowUp" && activeSubmenu !== null) {
          event.preventDefault();
          handleMoveSelection(-1);
        } else if (event.key === "ArrowDown" && activeSubmenu !== null) {
          event.preventDefault();
          handleMoveSelection(1);
        } else if (event.key === "Enter" && activeSubmenu !== null) {
          event.preventDefault();
          handleConfirmCurrent();
        }
      }

      if (event.key === "Escape" && document.activeElement !== inputRef.current) {
        handleCancelOrRefocusMenu();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeSubmenu,
    audioHooks,
    executeCommand,
    finishBootImmediately,
    handleCancelOrRefocusMenu,
    handleConfirmCurrent,
    handleMoveSelection,
    power,
    pulseKey,
    scrollCrtByPage,
    triggerRecoil,
  ]);

  const handlePromptKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (power !== "on") {
      event.preventDefault();
      return;
    }

    if (event.key === "PageUp") {
      event.preventDefault();
      scrollCrtByPage(-1);
      return;
    }

    if (event.key === "PageDown") {
      event.preventDefault();
      scrollCrtByPage(1);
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
      // Move interactive menu/picker when one is active AND prompt is empty (not cycling history).
      // Otherwise cycle previously executed bash commands.
      const shouldMoveMenu =
        activeSubmenu !== null && inputValue.length === 0 && historyCursor === null;
      if (shouldMoveMenu) {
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

  const hardwareState: ConsoleHardwareState = useMemo(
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
      onTriggerPrinter: () => {
        triggerPrinter();
      },
      onStepTextSize: handleStepTextSize,
      onCycleTextSize: handleCycleTextSize,
      onSocialAction: (channel) => handleSocialAction(channel, true),
    }),
    [
      activeKeys,
      alertBeaconActive,
      bootPhase,
      handleCycleTextSize,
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

  const printerLabel = getPrinterStatusLabel(printerState);

  const consoleContextValue = useMemo(
    () => ({
      selectedMenuIndex,
      selectedPortfolioIndex,
      executeCommand: (cmd: string) => executeCommand(cmd),
    }),
    [executeCommand, selectedMenuIndex, selectedPortfolioIndex],
  );

  // When 3D WebGL canvas is active, keep the semantic HTML controls visually hidden until keyboard-focused
  // so there is no permanent duplicate dashboard bar below the 3D Console.
  const hardwareNavVisibility =
    HardwareViewport && hasWebGL
      ? "sr-only focus-within:not-sr-only focus-within:mt-3"
      : "mt-4";

  return (
    <ConsoleContext.Provider value={consoleContextValue}>
      <div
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
          {HardwareViewport ? <HardwareViewport state={hardwareState} /> : null}

          {/* Recessed Semantic DOM CRT Screen aligned inside the 3D Console bezel */}
          <motion.main
            aria-label="CRT Screen"
            style={reducedMotion ? undefined : { rotateX: crtRotateX, rotateY: crtRotateY }}
            className={`crt-screen-frame absolute z-10 flex flex-col overflow-hidden rounded-[14px] border border-zinc-800/90 bg-[var(--crt-bg)] font-mono text-[var(--crt-fg)] shadow-[inset_0_0_28px_rgba(0,0,0,0.9)] ${
              isMobileLayout
                ? "left-[9.2%] top-[22.8%] h-[34.4%] w-[81.6%]"
                : "left-[13.55%] top-[19.44%] h-[61.12%] w-[44.5%]"
            } ${TEXT_SIZE_CLASSES[textSize]}`}
            onClick={() => {
              if (power === "on" && !isMobileLayout) {
                inputRef.current?.focus();
              }
            }}
          >
            {power === "off" ? (
              <div
                role="status"
                aria-label="Console powered off"
                className="flex h-full w-full items-center justify-center bg-[#030405] text-xs tracking-widest text-zinc-700"
              >
                <span className="sr-only">Console powered off</span>
              </div>
            ) : power === "powering-off" ? (
              <div
                role="status"
                aria-label="Console powering off"
                className="flex h-full w-full items-center justify-center bg-[#030405]"
              >
                <div className="crt-collapse-beam h-[2px] w-4/5 bg-emerald-200/90 shadow-[0_0_18px_rgba(167,243,208,0.9)]" />
              </div>
            ) : power === "booting" ? (
              <BootSequenceOverlay
                bootPhase={bootPhase}
                bootProgress={bootProgress}
                reducedMotion={reducedMotion}
                onSkip={finishBootImmediately}
              />
            ) : (
              <motion.div
                key={`terminal-session-${justBootedSeq}`}
                initial={
                  justBootedSeq > 0 ? { opacity: 0 } : false
                }
                animate={{ opacity: 1 }}
                transition={{ duration: reducedMotion ? 0.08 : 0.35 }}
                className="flex h-full flex-col"
              >
                {/* Scrollable Append-Only Terminal History */}
                <div
                  ref={scrollRef}
                  tabIndex={0}
                  role="log"
                  aria-label="Terminal History"
                  aria-live="polite"
                  aria-relevant="additions"
                  className={`flex-1 space-y-4 overflow-y-auto p-3.5 focus:outline-none sm:p-4 ${
                    reducedMotion ? "" : "scroll-smooth"
                  }`}
                >
                  {showSsrInitial && children ? (
                    <div ref={ssrEntryRef}>{children}</div>
                  ) : null}

                  {entries.map((entry) => (
                    <article
                      key={entry.id}
                      ref={(node) => {
                        entryRefs.current[entry.id] = node;
                      }}
                    >
                      <CommandPromptLine command={entry.command} />
                      <TerminalEntryOutput entry={entry} />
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
              </motion.div>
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

        {/* Accessible Hardware Controls (keyboard/screen-reader & non-WebGL fallback) */}
        <nav
          aria-label="Console Hardware Controls"
          className={`${hardwareNavVisibility} flex w-full ${
            isMobileLayout ? "max-w-[430px]" : "max-w-[1160px]"
          } flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800/80 bg-zinc-950/90 px-3.5 py-2.5 text-xs text-zinc-300`}
        >
          {/* Signal Monitor live status */}
          <div
            aria-label={`Signal Monitor (${signalMode})`}
            className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-black/60 px-2.5 py-1.5 font-mono text-[11px]"
          >
            <span className={`h-2 w-2 rounded-full ${getSignalDotClass(signalMode)}`} />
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
            {KEYPAD_KEYS.map((key) => {
              const pressed = Boolean(activeKeys[key]);
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={`Navigation Keypad ${key}`}
                  aria-pressed={pressed}
                  onClick={() => handlePressKeypad(key)}
                  className={`rounded border px-2 py-1 font-mono text-[11px] transition-colors ${
                    pressed
                      ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                      : "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-500"
                  }`}
                >
                  {KEYPAD_GLYPH[key]}
                </button>
              );
            })}
          </div>

          {/* Social Deck */}
          <div className="flex items-center gap-1.5" role="group" aria-label="Social Deck">
            <a
              href={CONTACT.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Social Deck GitHub"
              onClick={() => handleSocialAction("github", false)}
              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 hover:border-zinc-500"
            >
              GitHub
            </a>
            <a
              href={CONTACT.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Social Deck LinkedIn"
              onClick={() => handleSocialAction("linkedin", false)}
              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 hover:border-zinc-500"
            >
              LinkedIn
            </a>
            <a
              href={`mailto:${CONTACT.email}`}
              aria-label="Social Deck Email"
              onClick={() => handleSocialAction("email", false)}
              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 hover:border-zinc-500"
            >
              Email
            </a>
          </div>

          {/* Thermal Printer */}
          <div className="flex items-center gap-2" role="group" aria-label="Thermal Printer">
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
              onClick={() => triggerPrinter()}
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
              {safetyCoverOpen ? "Cover OPEN · ALERT" : "Safety Cover"}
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
