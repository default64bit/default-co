"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ComponentType,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { motion, useMotionValue, useSpring, type MotionValue } from "motion/react";
import { PORTFOLIOS, PROFILE } from "@/content/site";
import { autocompleteCommand, parseCommand, routeToCommand } from "@/lib/console/commands";
import {
  INITIAL_RECOIL,
  createEntryForRoute,
  createRecoilImpulse,
  cycleTextSize,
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
  MENU_ITEMS,
  type ActiveKeypadMap,
  type ActiveSubmenu,
  type BootPhase,
  type ConsoleAudioHooks,
  type CrtTheme,
  type Keycap,
  type KeypadKey,
  type PowerState,
  type PrinterState,
  type RecoilImpulse,
  type SignalMode,
  type SocialChannel,
  type TerminalEntry,
  type TextSizeStep,
} from "@/lib/console/types";
import type { CrtGlassOverlayProps } from "./CrtGlassOverlay";
import { useModuleTurn } from "./moduleMotion";
import { HardwareControls } from "./HardwareControls";
import { alertBulbAnchor, bulbOriginInRect } from "./alertBeacon";
import { bounds, hardwareLayout, type Actuator } from "./hardwareLayout";
import { BootSequenceOverlay } from "./BootSequenceOverlay";
import { CommandPromptBar } from "./CommandPromptBar";
import { ConsoleContext } from "./ConsoleContext";
import { MastheadAvatar, type MastheadAvatarProps } from "./MastheadAvatar";
import { CommandPromptLine, TerminalEntryOutput } from "./TerminalViews";
import { getPortfolioBySlug } from "@/content/site";

type KeyContact = { key: Keycap | SocialChannel; x: number; y: number; down: boolean };

export interface ConsoleHardwareState {
  layout: ReturnType<typeof hardwareLayout>;
  power: PowerState;
  bootPhase: BootPhase;
  safetyCoverOpen: boolean;
  alertBeaconActive: boolean;
  signalMode: SignalMode;
  signalPulse: number;
  printerState: PrinterState;
  textSize: TextSizeStep;
  activeKeys: ActiveKeypadMap;
  activeSocial: SocialChannel | null;
  keyContact: MotionValue<KeyContact | null>;
  recoil: RecoilImpulse;
  reducedMotion: boolean;
  isMobileLayout: boolean;
  showPrinter: boolean;
  moduleTurn: MotionValue<number>;
  moduleFrame: MotionValue<number | null>;
  onToggleModule: () => void;
  onToggleSafetyCover: () => void;
  onTogglePowerSwitch: () => void;
  onCapContact: (key: Keycap, down: boolean) => void;
  onPressKeypad: (key: KeypadKey, fromPointer?: boolean) => void;
  onTriggerPrinter: (fromPointer?: boolean) => void;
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
  CrtOverlay?: ComponentType<CrtGlassOverlayProps>;
  /** Optional masthead profile avatar component override. */
  ProfileAvatar?: ComponentType<MastheadAvatarProps>;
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
  ProfileAvatar = MastheadAvatar,
}: ConsoleShellProps) {
  const resolvedInitialRoute =
    initialRoute ?? (typeof window !== "undefined" ? window.location.pathname : "/");
  const [initialRoutePath] = useState(
    () => resolvedInitialRoute.replace(/\/+$/, "") || "/",
  );
  const initialRouteRef = useRef(initialRoutePath);

  const [power, setPower] = useState<PowerState>("on");
  const [bootPhase, setBootPhase] = useState<BootPhase>("idle");
  const [bootProgress, setBootProgress] = useState(0);
  const [justBootedSeq, setJustBootedSeq] = useState(0);
  const [safetyCoverOpen, setSafetyCoverOpen] = useState(false);
  const [signalMode, setSignalMode] = useState<SignalMode>("idle");
  const [signalPulse, setSignalPulse] = useState(0);
  const flashId = useRef(0);
  const socialRelease = useRef(0);
  const contacts = useRef(new Map<Keycap, number>());
  const releases = useRef(new Map<Keycap, number>());
  const [printerState, setPrinterState] = useState<PrinterState>("ready");
  const [printerReloading, setPrinterReloading] = useState(false);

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
  const [printerSelected, setPrinterSelected] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [extraWidth, setExtraWidth] = useState(0);
  const [consoleMaxWidth, setConsoleMaxWidth] = useState<number | null>(null);
  const [isMobileLayout, setIsMobileLayout] = useState(false);

  const [showSsrInitial, setShowSsrInitial] = useState(Boolean(children));
  const [entries, setEntries] = useState<TerminalEntry[]>(() =>
    children ? [] : [createEntryForRoute(resolvedInitialRoute, "entry-initial")],
  );
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyCursor, setHistoryCursor] = useState<number | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [selectedMenuIndex, setSelectedMenuIndex] = useState(0);
  const [selectedPortfolioIndex, setSelectedPortfolioIndex] = useState(0);
  const [activeSubmenu, setActiveSubmenu] = useState<ActiveSubmenu>(() =>
    submenuForRoute(resolvedInitialRoute),
  );
  const [activeSocial, setActiveSocial] = useState<SocialChannel | null>(null);
  // Stream pointer motion to the demand-rendered scene without rerendering the terminal.
  const keyContact = useMotionValue<KeyContact | null>(null);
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
    crtPitchRaw.set(recoil.pitchDeg * 0.62);
    crtYawRaw.set(recoil.yawDeg * 0.62);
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
    contacts.current.clear();
    releases.current.clear();
    timersRef.current = [];
    intervalsRef.current = [];
  }, []);

  useEffect(() => clearScheduled, [clearScheduled]);

  // Resolve the touch layout before painting interactive hit areas, including rotated phones.
  useLayoutEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileQuery = window.matchMedia(
      "(max-width: 899px), (max-width: 1024px) and (pointer: coarse), (max-width: 1024px) and (max-height: 500px)",
    );

    const update = () => {
      setReducedMotion(motionQuery.matches);
      setIsMobileLayout(mobileQuery.matches);
      if (mobileQuery.matches) {
        setExtraWidth(0);
        setConsoleMaxWidth(null);
        return;
      }
      // Fit the full 853-unit case below the masthead, scaling controls and hit areas together.
      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      const viewportHeight = window.innerHeight;
      const mastheadH = Math.min(Math.max(viewportHeight * 0.098, 70), 112);
      const mastheadGap = Math.min(Math.max(viewportHeight * 0.024, 14), 28);
      const availH = Math.max(320, viewportHeight * 0.92 - mastheadH - mastheadGap);
      const maxConsoleW = Math.min(viewportWidth * 0.92, 1200);
      const neededArtboardW = (maxConsoleW * 853) / availH;
      const nextExtra = Math.max(0, Math.min(520, neededArtboardW - 1268));
      const maxWidthForHeight = Math.floor((availH * (1268 + nextExtra)) / 853);
      setExtraWidth(nextExtra);
      setConsoleMaxWidth(Math.min(maxConsoleW, maxWidthForHeight));
    };
    update();

    window.addEventListener("resize", update);
    motionQuery.addEventListener?.("change", update);
    mobileQuery.addEventListener?.("change", update);
    return () => {
      window.removeEventListener("resize", update);
      motionQuery.removeEventListener?.("change", update);
      mobileQuery.removeEventListener?.("change", update);
    };
  }, []);

  // Long outputs should open at their heading, including on direct links.
  useEffect(() => {
    const el = scrollRef.current;
    const latest = entries.at(-1);
    if (!el || !latest) return;
    const entry = entryRefs.current[latest.id];
    if (!entry) return;
    el.scrollTop = entry.offsetTop - parseFloat(getComputedStyle(el).paddingTop || "0");
  }, [entries]);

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

  const layout = useMemo(
    () => hardwareLayout(isMobileLayout, extraWidth),
    [isMobileLayout, extraWidth],
  );
  const triggerRecoil = useCallback(
    (control: Actuator, strength = 1) => {
      if (reducedMotion) return;
      const [x, y, w, h] = layout.controls[control];
      const xNorm = (2 * x + w) / layout.width - 1;
      const yNorm = (2 * y + h) / layout.height - 1;
      setRecoil((prev) => createRecoilImpulse(prev, xNorm, yNorm, strength));
    },
    [layout, reducedMotion],
  );

  const flashSignal = useCallback(
    (mode: SignalMode, durationMs = 700) => {
      // Never overwrite the Signal Monitor progress bar while CV is printing
      if (printerStateRef.current === "printing" && mode !== "off" && mode !== "booting") {
        return;
      }
      const id = ++flashId.current;
      setSignalMode(mode);
      setSignalPulse(id);
      scheduleTimeout(() => {
        if (id !== flashId.current) return;
        setSignalMode((current) => {
          if (printerStateRef.current === "printing") return "printing";
          return current === mode ? "idle" : current;
        });
      }, durationMs);
    },
    [scheduleTimeout],
  );

  // Let a fast tap finish the downstroke. A held pointer releases on lift,
  // independent of how long the command (especially printing) takes.
  const onCapContact = useCallback(
    (key: Keycap, down: boolean) => {
      if (down) {
        if (power !== "on" && power !== "booting") return;
        contacts.current.set(key, performance.now());
        releases.current.delete(key);
        setActiveKeys((prev) => ({ ...prev, [key]: true }));
        return;
      }
      const start = contacts.current.get(key);
      if (start === undefined) return;
      contacts.current.delete(key);
      const id = scheduleTimeout(
        () => {
          if (releases.current.get(key) !== id) return;
          releases.current.delete(key);
          setActiveKeys((prev) => ({ ...prev, [key]: false }));
        },
        Math.max(0, 145 - (performance.now() - start)),
      );
      releases.current.set(key, id);
    },
    [power, scheduleTimeout],
  );

  const pulseKey = useCallback(
    (key: Keycap) => {
      if (contacts.current.has(key)) return;
      onCapContact(key, true);
      onCapContact(key, false);
    },
    [onCapContact],
  );

  const finishBootImmediately = useCallback(() => {
    clearScheduled();
    setActiveKeys({});
    setActiveSocial(null);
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
    printerStateRef.current = "ready";
    setPrinterState("ready");
    setPrinterReloading(false);
    setActiveKeys({});
    setActiveSocial(null);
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

  const triggerPrinter = useCallback(
    (fromPointer = false): boolean => {
      if (power !== "on") return false;
      if (printerStateRef.current !== "ready") return false;

      if (!fromPointer) pulseKey("download");
      triggerRecoil("download", 0.9);
      audioHooks?.onPrinterFeed?.();
      onDownloadCv(PROFILE.cvPath, PROFILE.cvFileName);

      printerStateRef.current = "printing";
      setPrinterState("printing");
      setPrinterReloading(false);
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
        if (!reducedMotion) {
          setPrinterReloading(true);
          scheduleTimeout(() => {
            setPrinterReloading(false);
          }, 540);
        }
      }, 2650);

      return true;
    },
    [audioHooks, onDownloadCv, power, pulseKey, reducedMotion, scheduleTimeout, triggerRecoil],
  );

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
        flashSignal("navigating");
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
        flashSignal("navigating");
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

      const existing = [...entries].reverse().find((item) => routePathOfEntry(item) === targetPath);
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
    triggerRecoil("rocker", 0.85);
    setSafetyCoverOpen(!safetyCoverOpen);
    audioHooks?.onSafetyCoverToggle?.(!safetyCoverOpen);
  }, [audioHooks, safetyCoverOpen, triggerRecoil]);

  const handleTogglePowerSwitch = useCallback(() => {
    triggerRecoil("rocker", 1.05);
    if (!safetyCoverOpen) {
      return;
    }

    if (power === "on") {
      clearScheduled();
      setActiveKeys({});
      setActiveSocial(null);
      setPower("powering-off");
      audioHooks?.onSwitchToggle?.("powering-off");
      scheduleTimeout(
        () => {
          setPower("off");
          setSignalMode("off");
          printerStateRef.current = "ready";
          setPrinterState("ready");
          setPrinterReloading(false);
        },
        reducedMotion ? 120 : 420,
      );
      scheduleTimeout(
        () => {
          setSafetyCoverOpen(false);
          audioHooks?.onSafetyCoverToggle?.(false);
        },
        reducedMotion ? 260 : 900,
      );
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
      triggerRecoil("wheel", 0.72);
      const next = stepTextSize(readStoredTextSize(), delta);
      writeStoredTextSize(next);
    },
    [triggerRecoil],
  );

  const handleCycleTextSize = useCallback(() => {
    triggerRecoil("wheel", 0.72);
    const next = cycleTextSize(readStoredTextSize());
    writeStoredTextSize(next);
  }, [triggerRecoil]);

  const handleSocialAction = useCallback(
    (channel: SocialChannel) => {
      setActiveSocial(channel);
      const id = scheduleTimeout(() => {
        if (socialRelease.current === id) setActiveSocial(null);
      }, 110);
      socialRelease.current = id;
      triggerRecoil(channel, 0.82);
      audioHooks?.onKeypress?.(`social:${channel}`);
      if (power === "on") {
        flashSignal("navigating");
      }
    },
    [audioHooks, flashSignal, power, scheduleTimeout, triggerRecoil],
  );

  // Scroll only the CRT, keeping the keypad under the user's finger.
  const revealSelection = useCallback(
    (picker: NonNullable<ActiveSubmenu>, index: number) => {
      const history = scrollRef.current;
      if (!history) return;
      const lists = history.querySelectorAll(`[data-picker="${picker}"]`);
      const item = lists[lists.length - 1]?.children[index];
      if (!item) return;
      const viewport = history.getBoundingClientRect();
      const card = item.getBoundingClientRect();
      if (card.top >= viewport.top && card.bottom <= viewport.bottom) return;
      const inset = Math.max(0, (viewport.height - card.height) / 2);
      history.scrollTo?.({
        top: Math.max(0, history.scrollTop + card.top - viewport.top - inset),
        behavior: reducedMotion ? "instant" : "smooth",
      });
    },
    [reducedMotion],
  );

  const handleMoveSelection = useCallback(
    (delta: -1 | 1) => {
      if (!activeSubmenu) return;
      const projects = activeSubmenu === "portfolios";
      const index = projects ? selectedPortfolioIndex : selectedMenuIndex;
      const count = projects ? PORTFOLIOS.length : MENU_ITEMS.length;
      const next = (index + delta + count) % count;
      if (projects) setSelectedPortfolioIndex(next);
      else setSelectedMenuIndex(next);
      revealSelection(activeSubmenu, next);
    },
    [activeSubmenu, revealSelection, selectedMenuIndex, selectedPortfolioIndex],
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
    if (hasMenuVisible) {
      revealSelection("menu", 0);
    } else {
      executeCommand("menu", { syncUrl: false, recordHistory: false });
    }
  }, [entries, executeCommand, inputValue, revealSelection, showSsrInitial]);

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
    (key: KeypadKey, fromPointer = false) => {
      if (!fromPointer) pulseKey(key);
      triggerRecoil(key, 0.9);
      audioHooks?.onKeypress?.(key);

      if (power === "booting") {
        if (key === "Esc" || key === "Enter") {
          finishBootImmediately();
        }
        return;
      }

      // While powered OFF / powering-off, keep key backlights dim and ignore terminal inputs
      if (power !== "on") return;

      switch (key) {
        case "Up":
        case "Left":
          flashSignal("typing");
          if (activeSubmenu) handleMoveSelection(-1);
          else scrollCrtByPage(-1);
          break;
        case "Down":
        case "Right":
          flashSignal("typing");
          if (activeSubmenu) handleMoveSelection(1);
          else scrollCrtByPage(1);
          break;
        case "Enter":
          handleConfirmCurrent();
          break;
        case "Clear":
          executeCommand("clear");
          break;
        case "Esc":
          flashSignal("typing");
          handleCancelOrRefocusMenu();
          break;
      }
    },
    [
      activeSubmenu,
      scrollCrtByPage,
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
        triggerRecoil("Clear", 0.8);
        audioHooks?.onKeypress?.("Clear");
        executeCommand("clear");
        return;
      }

      // The native click already animates a focused control on Enter.
      if (event.key === "Enter" && document.activeElement?.matches("button, a")) return;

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
        if (event.key.startsWith("Arrow")) flashSignal("typing");
        triggerRecoil(mapped, 0.55);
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
    flashSignal,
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

    if (event.key === "Tab" && !event.shiftKey && inputValue) {
      const completed = autocompleteCommand(inputValue);
      if (completed !== inputValue) {
        event.preventDefault();
        setInputValue(completed);
        flashSignal("typing");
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
          historyCursor === null ? commandHistory.length - 1 : Math.max(0, historyCursor - 1);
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

  const toggleModule = useCallback(() => {
    if (printerState !== "ready") return;
    setPrinterSelected((value) => !value);
    triggerRecoil("selector", 0.6);
  }, [printerState, triggerRecoil]);

  const showPrinter = printerSelected || printerState !== "ready";
  const moduleTurn = useMotionValue(0);
  const moduleFrame = useMotionValue<number | null>(null);
  useModuleTurn(moduleTurn, showPrinter, reducedMotion || !isMobileLayout);

  const hardwareState: ConsoleHardwareState = useMemo(
    () => ({
      power,
      bootPhase,
      safetyCoverOpen,
      alertBeaconActive,
      signalMode,
      signalPulse,
      layout,
      onCapContact,
      printerState,
      textSize,
      activeKeys,
      activeSocial,
      keyContact,
      recoil,
      reducedMotion,
      isMobileLayout,
      showPrinter,
      moduleTurn,
      moduleFrame,
      onToggleModule: toggleModule,
      onToggleSafetyCover: handleToggleSafetyCover,
      onTogglePowerSwitch: handleTogglePowerSwitch,
      onPressKeypad: handlePressKeypad,
      onTriggerPrinter: triggerPrinter,
      onStepTextSize: handleStepTextSize,
      onCycleTextSize: handleCycleTextSize,
      onSocialAction: handleSocialAction,
    }),
    [
      activeKeys,
      activeSocial,
      keyContact,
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
      showPrinter,
      moduleTurn,
      moduleFrame,
      toggleModule,
      recoil,
      reducedMotion,
      safetyCoverOpen,
      signalMode,
      signalPulse,
      layout,
      onCapContact,
      textSize,
      triggerPrinter,
    ],
  );

  const bulbAnchor = useMemo(
    () => alertBulbAnchor(layout.controls.rocker, isMobileLayout),
    [layout.controls.rocker, isMobileLayout],
  );

  const glass = (variant: CrtGlassOverlayProps["variant"]) =>
    CrtOverlay ? (
      <CrtOverlay
        variant={variant}
        power={power}
        alertActive={alertBeaconActive}
        theme={crtTheme}
        reducedMotion={reducedMotion}
        bulbOrigin={bulbOriginInRect(
          variant === "signal" ? layout.signal : layout.screen,
          bulbAnchor,
        )}
      />
    ) : null;

  const home = showSsrInitial
    ? entries.length === 0 && initialRoutePath === "/"
    : entries.length === 1 && entries[0].kind === "menu";

  const activeBreadcrumb = useMemo(() => {
    const latest = entries.at(-1);
    const homeCrumb = { label: "Home", href: "/", command: "menu" };
    const portfoliosCrumb = { label: "Portfolios", href: "/portfolios", command: "portfolios" };
    if (latest) {
      switch (latest.kind) {
        case "menu":
          return { route: "/", segments: [homeCrumb], active: "Overview" };
        case "about":
        case "neofetch":
          return { route: "/about", segments: [homeCrumb], active: "About" };
        case "work-history":
          return { route: "/work-history", segments: [homeCrumb], active: "Work History" };
        case "portfolios":
          return { route: "/portfolios", segments: [homeCrumb], active: "Portfolios" };
        case "portfolio-detail": {
          const project = getPortfolioBySlug(latest.slug);
          return {
            route: `/portfolios/${latest.slug}`,
            segments: [homeCrumb, portfoliosCrumb],
            active: project?.title ?? latest.slug,
          };
        }
        case "contact":
          return { route: "/contact", segments: [homeCrumb], active: "Contact" };
        case "help":
          return { route: "/help", segments: [homeCrumb], active: "Command Guide" };
        default:
          return { route: "/", segments: [homeCrumb], active: latest.command || "Terminal" };
      }
    }
    if (showSsrInitial) {
      const path = initialRoutePath;
      if (path === "/about") return { route: "/about", segments: [homeCrumb], active: "About" };
      if (path === "/work-history")
        return { route: "/work-history", segments: [homeCrumb], active: "Work History" };
      if (path === "/portfolios")
        return { route: "/portfolios", segments: [homeCrumb], active: "Portfolios" };
      if (path.startsWith("/portfolios/")) {
        const slug = path.slice("/portfolios/".length);
        const project = getPortfolioBySlug(slug);
        return {
          route: path,
          segments: [homeCrumb, portfoliosCrumb],
          active: project?.title ?? slug,
        };
      }
      if (path === "/contact") return { route: "/contact", segments: [homeCrumb], active: "Contact" };
    }
    return { route: "/", segments: [homeCrumb], active: "Overview" };
  }, [entries, initialRoutePath, showSsrInitial]);

  const topNavItems = [
    { label: "Home", href: "/", command: "menu", match: "/" },
    { label: "Portfolios", href: "/portfolios", command: "portfolios", match: "/portfolios" },
    { label: "Work", href: "/work-history", command: "work-history", match: "/work-history" },
    { label: "About", href: "/about", command: "about", match: "/about" },
    { label: "Contact", href: "/contact", command: "contact", match: "/contact" },
  ] as const;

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
        className={`console-page console-theme-${crtTheme}`}
        data-power={power}
        data-mobile={isMobileLayout}
        data-printer={printerState}
        data-printer-reloading={printerReloading}
        data-alert={alertBeaconActive}
      >
        <div
          className="console-size"
          style={
            !isMobileLayout && consoleMaxWidth !== null
              ? { maxWidth: `${consoleMaxWidth}px` }
              : undefined
          }
        >
          <header className="masthead">
            <div className="masthead-avatar">
              <ProfileAvatar
                alt="Steaming 3D ASCII coffee mug"
                isMobileLayout={isMobileLayout}
              />
            </div>
            <div className="masthead-copy">
              <div className="masthead-brand">{PROFILE.brand}</div>
              <p>{PROFILE.role}</p>
            </div>
          </header>
          <motion.div
            className="console-body"
            style={
              {
                "--artboard": layout.width,
                aspectRatio: `${layout.width} / ${layout.height}`,
                rotateX: reducedMotion ? 0 : crtRotateX,
                rotateY: reducedMotion ? 0 : crtRotateY,
              } as CSSProperties
            }
          >
            <div className="chassis" />
            {HardwareViewport ? <HardwareViewport state={hardwareState} /> : null}
            <HardwareControls state={hardwareState} signalGlass={glass("signal")} />
            <main
              aria-label="CRT Screen"
              style={bounds(layout.screen)}
              data-home={home}
              data-size={textSize}
              className="crt-screen-frame absolute z-10 flex flex-col overflow-hidden text-[var(--crt-fg)]"
              onClick={() => {
                if (power === "on" && !isMobileLayout && !window.getSelection()?.toString()) {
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
                  initial={justBootedSeq > 0 ? { opacity: 0 } : false}
                  animate={{ opacity: 1 }}
                  transition={{ duration: reducedMotion ? 0.08 : 0.35 }}
                  className="terminal-session flex h-full flex-col"
                >
                  {/* Modern Dark Window Chrome & Quick Navigation */}
                  <div
                    className="crt-topbar shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="crt-breadcrumb">
                      <span className="crt-brand-mark" aria-hidden="true">
                        /
                      </span>
                      {activeBreadcrumb.segments.map((seg) => (
                        <span key={seg.href} className="inline-flex items-center gap-[0.45em]">
                          <a
                            href={seg.href}
                            className="crt-crumb-link"
                            onClick={(e) => {
                              e.preventDefault();
                              executeCommand(seg.command);
                            }}
                          >
                            {seg.label}
                          </a>
                          <span className="crt-crumb-sep" aria-hidden="true">
                            {"//"}
                          </span>
                        </span>
                      ))}
                      <span className="crt-crumb-active">
                        <span className="crt-live-dot" aria-hidden="true" />
                        <span className="truncate">{activeBreadcrumb.active}</span>
                      </span>
                    </div>

                    <nav aria-label="Console navigation" className="crt-nav">
                      {topNavItems.map((item) => {
                        const isActive =
                          item.match === "/"
                            ? activeBreadcrumb.route === "/"
                            : activeBreadcrumb.route.startsWith(item.match);
                        return (
                          <a
                            key={item.href}
                            href={item.href}
                            data-active={isActive}
                            className="crt-nav-link"
                            onClick={(e) => {
                              e.preventDefault();
                              executeCommand(item.command);
                            }}
                          >
                            {item.label}
                          </a>
                        );
                      })}
                    </nav>
                  </div>

                  {/* Scrollable Append-Only Terminal History */}
                  <div
                    ref={scrollRef}
                    tabIndex={0}
                    role="log"
                    aria-label="Terminal History"
                    aria-live="polite"
                    aria-relevant="additions"
                    className={`history flex-1 space-y-8 overflow-y-auto focus:outline-none ${
                      reducedMotion ? "" : "scroll-smooth"
                    }`}
                  >
                    {showSsrInitial && children ? <div ref={ssrEntryRef}>{children}</div> : null}

                    {entries.map((entry) => (
                      <article
                        key={entry.id}
                        ref={(node) => {
                          entryRefs.current[entry.id] = node;
                        }}
                      >
                        {!home && <CommandPromptLine command={entry.command} />}
                        <TerminalEntryOutput entry={entry} />
                      </article>
                    ))}
                  </div>

                  {/* Modern CLI Command Prompt with Persistent Custom Caret & Command Suggestions */}
                  <CommandPromptBar
                    inputRef={inputRef}
                    value={inputValue}
                    disabled={power !== "on"}
                    isMobileLayout={isMobileLayout}
                    onChange={(nextValue) => {
                      setInputValue(nextValue);
                      setHistoryCursor(null);
                      flashSignal("typing");
                    }}
                    onKeyDown={handlePromptKeyDown}
                    onSubmit={handleFormSubmit}
                    onRunSuggestion={(command) => executeCommand(command)}
                    onAutocomplete={(completed) => {
                      setInputValue(completed);
                      flashSignal("typing");
                    }}
                  />
                </motion.div>
              )}

              {/* WebGL2 / CSS CRT Glass Shader Overlay */}
              {glass("terminal")}
            </main>
          </motion.div>
        </div>
      </div>
    </ConsoleContext.Provider>
  );
}
