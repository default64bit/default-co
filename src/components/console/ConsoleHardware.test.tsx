import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ConsoleShell,
  type ConsoleHardwareState,
} from "@/components/console/ConsoleShell";

function mockMatchMedia(reducedMotion: boolean, isMobile = false, coarse = false) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("prefers-reduced-motion")
        ? reducedMotion
        : query.includes("max-width")
          ? isMobile || (coarse && query.includes("pointer: coarse"))
          : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe("ConsoleShell — Hardware Modules, Power, Printer, Recoil & Persistence", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
    mockMatchMedia(false, false);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("mirrors physical keyboard presses onto the Navigation Keypad", () => {
    vi.useFakeTimers();
    render(<ConsoleShell initialRoute="/" />);

    const upButton = screen.getByRole("button", { name: "Navigation Keypad Up" });
    const enterButton = screen.getByRole("button", { name: "Navigation Keypad Enter" });
    const clearButton = screen.getByRole("button", { name: "Navigation Keypad Clear" });

    expect(upButton).toHaveAttribute("aria-pressed", "false");

    fireEvent.keyDown(window, { key: "ArrowUp" });
    expect(upButton).toHaveAttribute("aria-pressed", "true");

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(upButton).toHaveAttribute("aria-pressed", "false");

    fireEvent.keyDown(window, { key: "Enter" });
    expect(enterButton).toHaveAttribute("aria-pressed", "true");

    fireEvent.keyDown(window, { key: "l", ctrlKey: true });
    expect(clearButton).toHaveAttribute("aria-pressed", "true");
  });

  it("sinks on contact, stays down while held and releases on cancellation without acting", () => {
    vi.useFakeTimers();
    const onDownloadCv = vi.fn();
    render(<ConsoleShell initialRoute="/" onDownloadCv={onDownloadCv} />);
    const up = screen.getByRole("button", { name: "Navigation Keypad Up" });
    fireEvent.pointerDown(up, { button: 0 });
    act(() => vi.advanceTimersByTime(500));
    expect(up).toHaveAttribute("aria-pressed", "true");
    fireEvent.pointerUp(up);
    act(() => vi.advanceTimersByTime(180));
    expect(up).toHaveAttribute("aria-pressed", "false");

    const pdf = screen.getByRole("button", { name: "Download PDF CV" });
    fireEvent.pointerDown(pdf, { button: 0 });
    expect(pdf).toHaveAttribute("data-pressed", "true");
    fireEvent.pointerCancel(pdf);
    act(() => vi.advanceTimersByTime(200));
    expect(pdf).toHaveAttribute("data-pressed", "false");
    expect(onDownloadCv).not.toHaveBeenCalled();
  });

  it("keeps the latest keystroke visible when typing quickly", () => {
    vi.useFakeTimers();
    render(<ConsoleShell initialRoute="/" />);
    const input = screen.getByRole("textbox", { name: /command prompt/i });
    fireEvent.change(input, { target: { value: "a" } });
    act(() => vi.advanceTimersByTime(250));
    fireEvent.change(input, { target: { value: "ab" } });
    act(() => vi.advanceTimersByTime(150));
    expect(screen.getByLabelText("Signal Monitor (typing)")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(900));
    expect(screen.getByLabelText("Signal Monitor (idle)")).toBeInTheDocument();
  });

  it("enforces 2-step Safety Cover -> Alert Beacon -> Power Switch shutdown and Boot Sequence", () => {
    vi.useFakeTimers();
    const onSafetyCoverToggle = vi.fn();
    const onSwitchToggle = vi.fn();
    const onBootLogoChime = vi.fn();

    render(
      <ConsoleShell
        initialRoute="/"
        audioHooks={{ onSafetyCoverToggle, onSwitchToggle, onBootLogoChime }}
      />,
    );

    const safetyCover = screen.getByRole("button", { name: "Toggle Safety Cover" });
    const powerSwitch = screen.getByRole("button", { name: "Toggle Power Switch" });

    // Power Switch is guarded while Safety Cover is closed
    fireEvent.click(powerSwitch);
    expect(powerSwitch).toHaveAttribute("aria-pressed", "true");
    expect(safetyCover).toHaveAttribute("aria-expanded", "false");

    // Flip Safety Cover open -> Alert Beacon activates
    fireEvent.click(safetyCover);
    expect(onSafetyCoverToggle).toHaveBeenCalledWith(true);
    expect(safetyCover).toHaveAttribute("aria-expanded", "true");
    expect(safetyCover).toHaveTextContent(/ALERT/i);

    // Toggle Power Switch OFF -> powering-off -> off, dims Signal Monitor & ignores keypad
    fireEvent.click(powerSwitch);
    expect(onSwitchToggle).toHaveBeenCalledWith("powering-off");
    expect(screen.getByRole("status", { name: "Console powering off" })).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByRole("status", { name: "Console powered off" })).toBeInTheDocument();
    expect(screen.getByLabelText("Signal Monitor (off)")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: /command prompt/i })).not.toBeInTheDocument();

    // Pressing keypad while powered OFF does NOT illuminate key backlights
    const enterKey = screen.getByRole("button", { name: "Navigation Keypad Enter" });
    fireEvent.click(enterKey);
    expect(enterKey).toHaveAttribute("aria-pressed", "false");

    // Safety Cover auto-closes after a beat
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(safetyCover).toHaveAttribute("aria-expanded", "false");

    // Re-open Safety Cover and toggle Power Switch back ON -> Boot Sequence
    fireEvent.click(safetyCover);
    fireEvent.click(powerSwitch);
    expect(onSafetyCoverToggle).toHaveBeenLastCalledWith(false);
    expect(screen.getByLabelText("Signal Monitor (booting)")).toBeInTheDocument();
    expect(
      screen.getByRole("status", { name: "Boot Sequence: loading" }),
    ).toBeInTheDocument();

    // Advance loading -> liftoff -> logo -> done -> on
    act(() => {
      vi.advanceTimersByTime(650);
    });
    expect(
      screen.getByRole("status", { name: "Boot Sequence: liftoff" }),
    ).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(
      screen.getByRole("status", { name: "Boot Sequence: logo" }),
    ).toBeInTheDocument();
    expect(onBootLogoChime).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(1250);
    });
    expect(powerSwitch).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("textbox", { name: /command prompt/i })).toBeInTheDocument();
  });

  it("runs skippable Boot Sequence via reboot command", async () => {
    const user = userEvent.setup();
    render(<ConsoleShell initialRoute="/" />);

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    await user.type(input, "reboot{Enter}");

    expect(
      screen.getByRole("status", { name: /Boot Sequence:/i }),
    ).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.getByRole("textbox", { name: /command prompt/i })).toBeInTheDocument();
  });

  it("runs Thermal Printer lifecycle, preserves Signal Monitor during typing, and guards duplicate triggers", () => {
    vi.useFakeTimers();
    const onDownloadCv = vi.fn();
    const onPrinterFeed = vi.fn();
    const onPrinterDrop = vi.fn();

    render(
      <ConsoleShell
        initialRoute="/"
        onDownloadCv={onDownloadCv}
        audioHooks={{ onPrinterFeed, onPrinterDrop }}
      />,
    );

    const downloadBtn = screen.getByRole("button", { name: "Download PDF CV" });
    expect(screen.getByLabelText("Thermal Printer status READY")).toBeInTheDocument();

    fireEvent.click(downloadBtn);
    expect(onDownloadCv).toHaveBeenCalledTimes(1);
    expect(onDownloadCv).toHaveBeenCalledWith(
      "/cv/kasra-keshvardoost-cv.pdf",
      "Kasra-Keshvardoost-CV.pdf",
    );
    expect(onPrinterFeed).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Thermal Printer status PRINTING")).toBeInTheDocument();
    expect(screen.getByLabelText("Signal Monitor (printing)")).toBeInTheDocument();

    expect(downloadBtn).toHaveAttribute("data-pressed", "true");
    act(() => vi.advanceTimersByTime(300));
    expect(downloadBtn).toHaveAttribute("data-pressed", "false");
    expect(downloadBtn).toBeDisabled();

    // Typing and running `cv` while already printing must NOT overwrite Signal Monitor or duplicate trigger
    const input = screen.getByRole("textbox", { name: /command prompt/i });
    fireEvent.change(input, { target: { value: "cv" } });
    expect(screen.getByLabelText("Signal Monitor (printing)")).toBeInTheDocument();
    fireEvent.submit(input.closest("form")!);
    expect(onDownloadCv).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Thermal Printer engaged/i)).not.toBeInTheDocument();

    // Duplicate button clicks are also ignored
    fireEvent.click(downloadBtn);
    expect(onDownloadCv).toHaveBeenCalledTimes(1);

    // Printing -> printed -> dropping -> ready
    act(() => {
      vi.advanceTimersByTime(950);
    });
    expect(screen.getByLabelText("Thermal Printer status PRINTED")).toBeInTheDocument();
    expect(screen.getByLabelText("Signal Monitor (printed)")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(onPrinterDrop).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(screen.getByLabelText("Thermal Printer status READY")).toBeInTheDocument();

    // Once ready again, `cv` command triggers printing cleanly
    fireEvent.change(input, { target: { value: "cv" } });
    fireEvent.submit(input.closest("form")!);
    expect(onDownloadCv).toHaveBeenCalledTimes(2);
    expect(screen.getByText(/Thermal Printer engaged/i)).toBeInTheDocument();
  });

  it.each(["Up", "Enter", "download"])("tilts %s without activating it or moving the chassis", (key) => {
    vi.useFakeTimers();
    let hardware!: ConsoleHardwareState;
    const SpyViewport = ({ state }: { state: ConsoleHardwareState }) => {
      hardware = state;
      return null;
    };
    const onDownloadCv = vi.fn();
    render(<ConsoleShell initialRoute="/" HardwareViewport={SpyViewport} onDownloadCv={onDownloadCv} />);
    const name = key === "download" ? "Download PDF CV" : `Navigation Keypad ${key}`;
    const button = screen.getByRole("button", { name });
    vi.spyOn(button, "getBoundingClientRect").mockReturnValue(new DOMRect(10, 20, 120, 80));
    const point = { clientX: 40, clientY: 80 };
    fireEvent.pointerMove(button, point);
    expect(hardware.keyContact.get()).toEqual({ key, x: -0.5, y: 0.5, down: false });
    expect(hardware.activeKeys).toEqual({});
    expect(hardware.recoil.sequence).toBe(0);
    fireEvent.pointerDown(button, { ...point, button: 0 });
    expect(hardware.keyContact.get()?.down).toBe(true);
    fireEvent.pointerCancel(button);
    act(() => vi.advanceTimersByTime(200));
    expect(hardware.keyContact.get()).toBeNull();
    expect(hardware.activeKeys).toHaveProperty(key, false);
    expect(onDownloadCv).not.toHaveBeenCalled();
    expect(hardware.recoil.sequence).toBe(0);
  });

  it.each([false, true])("tracks local pressure on a single Social Deck key (mobile %s)", (mobile) => {
    mockMatchMedia(false, mobile);
    let hardware!: ConsoleHardwareState;
    const SpyViewport = ({ state }: { state: ConsoleHardwareState }) => {
      hardware = state;
      return null;
    };
    render(<ConsoleShell initialRoute="/" HardwareViewport={SpyViewport} />);
    const link = screen.getByRole("link", { name: "Social Deck LinkedIn" });
    const size = mobile ? 52 : 100;
    vi.spyOn(link, "getBoundingClientRect").mockReturnValue(new DOMRect(10, 20, size, size));
    const point = { clientX: 10 + size * 0.75, clientY: 20 + size * 0.25 };
    fireEvent.pointerMove(link, point);
    expect(hardware.keyContact.get()).toEqual({ key: "linkedin", x: 0.5, y: -0.5, down: false });
    fireEvent.pointerDown(link, { ...point, button: 0 });
    fireEvent.pointerMove(link, { clientX: 10, clientY: 20 + size });
    expect(hardware.keyContact.get()).toEqual({ key: "linkedin", x: -1, y: 1, down: true });
    fireEvent.pointerCancel(link);
    expect(hardware.keyContact.get()).toBeNull();
    expect(hardware.activeSocial).toBeNull();
    expect(hardware.recoil.sequence).toBe(0);
    fireEvent.pointerDown(link, { ...point, button: 0, pointerType: "touch" });
    fireEvent.pointerUp(link, { ...point, pointerType: "touch" });
    expect(hardware.keyContact.get()).toBeNull();
    fireEvent.pointerMove(link, point);
    fireEvent.pointerLeave(link);
    expect(hardware.keyContact.get()).toBeNull();
  });

  it("wires Social Deck links with external targets, mailto, and Chassis Recoil", () => {
    vi.useFakeTimers();
    let latestState: ConsoleHardwareState | null = null;
    const SpyViewport = ({ state }: { state: ConsoleHardwareState }) => {
      latestState = state;
      return null;
    };

    render(<ConsoleShell initialRoute="/" HardwareViewport={SpyViewport} />);

    const github = screen.getByRole("link", { name: "Social Deck GitHub" });
    const linkedin = screen.getByRole("link", { name: "Social Deck LinkedIn" });
    const email = screen.getByRole("link", { name: "Social Deck Email" });

    expect(github).toHaveAttribute("href", "https://github.com/default64bit");
    expect(github).toHaveAttribute("target", "_blank");
    expect(github).toHaveAttribute("rel", "noopener noreferrer");

    expect(linkedin).toHaveAttribute("href", "https://linkedin.com/in/default64bit");
    expect(linkedin).toHaveAttribute("target", "_blank");

    expect(email).toHaveAttribute("href", "mailto:kasra@default.co");

    expect(latestState!.recoil.sequence).toBe(0);
    fireEvent.click(github);
    expect(latestState!.recoil.sequence).toBe(1);
    act(() => vi.advanceTimersByTime(70));
    fireEvent.click(linkedin);
    act(() => vi.advanceTimersByTime(90));
    expect(linkedin).toHaveAttribute("data-pressed", "true");
    act(() => vi.advanceTimersByTime(100));
    expect(linkedin).toHaveAttribute("data-pressed", "false");
  });

  it.each([false, true])("turns the size dial by drag, arrows and tap (mobile %s)", (mobile) => {
    mockMatchMedia(false, mobile);
    render(<ConsoleShell initialRoute="/" />);
    const knob = screen.getByRole("button", { name: "Cycle text size" });
    const main = screen.getByRole("main", { name: "CRT Screen" });
    expect(knob).toHaveAccessibleDescription("Medium text");
    fireEvent.keyDown(knob, { key: "ArrowDown" });
    expect(main).toHaveAttribute("data-size", "0");
    expect(screen.queryByLabelText("Signal Monitor (typing)")).toBeNull();
    fireEvent.keyDown(knob, { key: "ArrowRight" });
    expect(main).toHaveAttribute("data-size", "1");
    fireEvent.pointerDown(knob, { pointerId: 1, button: 0, clientX: 20, clientY: 48 });
    fireEvent.pointerMove(knob, { pointerId: 1, clientX: 20, clientY: 17 });
    fireEvent.pointerUp(knob, { pointerId: 1 });
    fireEvent.click(knob, { detail: 1 });
    expect(main).toHaveAttribute("data-size", "2");
    expect(knob).toHaveAccessibleDescription("Large text");
    fireEvent.click(knob);
    expect(main).toHaveAttribute("data-size", "0");
  });

  it("persists Text-Size Wheel step (across SM/MD/LG) and CRT theme in localStorage across reloads", async () => {
    const user = userEvent.setup();
    const { container, unmount } = render(<ConsoleShell initialRoute="/" />);

    expect(screen.getByText("MD")).toBeInTheDocument();
    expect(container.firstChild).toHaveClass("console-theme-default");

    await user.click(screen.getByRole("button", { name: "Increase text size (A+)" }));
    expect(screen.getByText("LG")).toBeInTheDocument();

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    await user.type(input, "theme amber{Enter}");
    expect(container.firstChild).toHaveClass("console-theme-amber");

    unmount();

    const remount = render(<ConsoleShell initialRoute="/" />);
    expect(screen.getByText("LG")).toBeInTheDocument();
    expect(remount.container.firstChild).toHaveClass("console-theme-amber");
    expect(
      screen.getByRole("button", { name: "Toggle Power Switch" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("triggers click-only Chassis Recoil via public HardwareViewport seam and causes zero tilt on hover", () => {
    let latestState: ConsoleHardwareState | null = null;
    const SpyViewport = ({ state }: { state: ConsoleHardwareState }) => {
      latestState = state;
      return null;
    };

    const { container } = render(
      <ConsoleShell initialRoute="/" HardwareViewport={SpyViewport} />,
    );

    expect(latestState!.recoil.sequence).toBe(0);
    expect(latestState!.recoil.pitchDeg).toBe(0);
    expect(latestState!.recoil.yawDeg).toBe(0);

    // Mouse hover/move across Console produces ZERO recoil/tilt
    const stage = container.firstElementChild!;
    fireEvent.mouseEnter(stage);
    fireEvent.mouseMove(stage, { clientX: 600, clientY: 200 });
    fireEvent.mouseMove(stage, { clientX: 50, clientY: 500 });
    expect(latestState!.recoil.sequence).toBe(0);
    expect(latestState!.recoil.pitchDeg).toBe(0);
    expect(latestState!.recoil.yawDeg).toBe(0);

    // Clicking a hardware key triggers directional recoil
    fireEvent.click(screen.getByRole("button", { name: "Navigation Keypad Enter" }));
    expect(latestState!.recoil.sequence).toBe(1);
    expect(latestState!.recoil.yawDeg).not.toBe(0);

    // 3D Text-Size Wheel cycle callback reaches all 3 steps: MD(1) -> LG(2) -> SM(0) -> MD(1)
    act(() => {
      latestState!.onCycleTextSize();
    });
    expect(latestState!.textSize).toBe(2);
    act(() => {
      latestState!.onCycleTextSize();
    });
    expect(latestState!.textSize).toBe(0);
    act(() => {
      latestState!.onCycleTextSize();
    });
    expect(latestState!.textSize).toBe(1);
  });

  it("suppresses Chassis Recoil impulses when prefers-reduced-motion is enabled", () => {
    mockMatchMedia(true, false);
    let latestState: ConsoleHardwareState | null = null;
    const SpyViewport = ({ state }: { state: ConsoleHardwareState }) => {
      latestState = state;
      return null;
    };

    render(<ConsoleShell initialRoute="/" HardwareViewport={SpyViewport} />);
    expect(latestState!.reducedMotion).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Navigation Keypad Enter" }));
    expect(latestState!.recoil.sequence).toBe(0);
  });

  it("keeps both mobile faces mounted but only the selected controls interactive", () => {
    mockMatchMedia(false, true);
    render(<ConsoleShell initialRoute="/" />);
    const toggle = screen.getByRole("switch", { name: "Keyboard / CV" });
    const keys = screen.getByLabelText("Navigation Keypad");
    const cv = screen.getByLabelText("Thermal Printer");
    expect(cv).toHaveAttribute("inert");
    expect(keys).not.toHaveAttribute("inert");
    fireEvent.click(toggle);
    expect(keys).toHaveAttribute("inert");
    expect(cv).not.toHaveAttribute("inert");
    fireEvent.click(toggle);
    expect(screen.getByRole("group", { name: "Navigation Keypad" })).toBe(keys);
    expect(cv).toHaveAttribute("inert");
  });

  it("keeps the legends on the last rendered frame until WebGL releases the module", () => {
    mockMatchMedia(false, true);
    let hardware!: ConsoleHardwareState;
    function Viewport({ state }: { state: ConsoleHardwareState }) {
      hardware = state;
      return null;
    }
    const { container } = render(<ConsoleShell initialRoute="/" HardwareViewport={Viewport} />);
    const rotor = container.querySelector<HTMLElement>(".module-rotor")!;
    const seated = rotor.style.transform;
    expect(rotor.dataset.face).toBe("keys");
    hardware.moduleFrame.set(0.5);
    const edge = rotor.style.transform;
    expect(edge).not.toBe(seated);
    hardware.moduleTurn.set(1);
    expect(rotor.style.transform).toBe(edge);
    hardware.moduleFrame.set(null);
    expect(rotor.style.transform).not.toBe(edge);
    expect(rotor.dataset.face).toBe("printer");
    expect(rotor.style.transform).not.toBe(seated);
    hardware.moduleTurn.set(0);
    expect(rotor.style.transform).toBe(seated);
    expect(rotor.dataset.face).toBe("keys");
  });

  it("seats the chosen face immediately with reduced motion", () => {
    mockMatchMedia(true, true);
    let hardware!: ConsoleHardwareState;
    function Viewport({ state }: { state: ConsoleHardwareState }) {
      hardware = state;
      return null;
    }
    render(<ConsoleShell initialRoute="/" HardwareViewport={Viewport} />);
    const toggle = screen.getByRole("switch", { name: "Keyboard / CV" });
    expect(hardware.moduleTurn.get()).toBe(0);
    fireEvent.click(toggle);
    expect(hardware.moduleTurn.get()).toBe(1);
    fireEvent.click(toggle);
    expect(hardware.moduleTurn.get()).toBe(0);
  });

  it("swaps the mobile keypad for the CV printer and keeps it visible during printing", () => {
    mockMatchMedia(false, true);
    vi.useFakeTimers();
    const download = vi.fn();
    render(<ConsoleShell initialRoute="/" onDownloadCv={download} />);
    const toggle = screen.getByRole("switch", { name: "Keyboard / CV" });
    expect(toggle).not.toBeChecked();
    expect(screen.queryByRole("group", { name: "Thermal Printer" })).toBeNull();
    fireEvent.click(toggle);
    expect(toggle).toBeChecked();
    expect(screen.queryByRole("group", { name: "Navigation Keypad" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Download PDF CV" }));
    expect(download).toHaveBeenCalledOnce();
    expect(toggle).toBeDisabled();
    act(() => vi.advanceTimersByTime(2700));
    fireEvent.click(toggle);
    expect(screen.getByRole("group", { name: "Navigation Keypad" })).toBeVisible();

    const input = screen.getByRole("textbox", { name: "Command prompt" });
    fireEvent.change(input, { target: { value: "cv" } });
    fireEvent.submit(input.closest("form")!);
    expect(toggle).toBeChecked();
    expect(screen.getByLabelText("Thermal Printer status PRINTING")).toBeVisible();
  });

  it("keeps the menu in the same order as the console artwork", () => {
    render(<ConsoleShell initialRoute="/" />);
    const menu = screen.getByRole("region", { name: "Default Console Home Menu" });
    expect(Array.from(menu.querySelectorAll("button"), button => button.textContent?.trim()))
      .toEqual(["Portfolios", "Contact", "Clear", "Work History", "About", "Help"]);
  });

  it("tilts toward the left and right sides of the portrait keypad", () => {
    mockMatchMedia(false, true);
    let yaw = 0;
    function Viewport({ state }: { state: ConsoleHardwareState }) {
      yaw = state.recoil.yawDeg;
      return null;
    }
    render(<ConsoleShell initialRoute="/" HardwareViewport={Viewport} />);
    fireEvent.click(screen.getByRole("button", { name: "Navigation Keypad Left" }));
    expect(yaw).toBeLessThan(0);
    fireEvent.keyDown(window, { key: "Enter" });
    expect(yaw).toBeGreaterThan(0);
  });

  it("returns the printer to ready when a reboot interrupts the feed", () => {
    vi.useFakeTimers();
    render(<ConsoleShell initialRoute="/" onDownloadCv={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Download PDF CV" }));
    const input = screen.getByRole("textbox", { name: "Command prompt" });
    fireEvent.change(input, {target: {value: "reboot"}});
    fireEvent.submit(input.closest("form")!);
    fireEvent.keyDown(window, {key:"Escape"});
    expect(screen.getByRole("button", {name: "Download PDF CV"})).toBeEnabled();
    expect(screen.getByLabelText("Thermal Printer status READY")).toBeVisible();
  });

  it("keeps the module switch available when a phone rotates past the desktop breakpoint", () => {
    mockMatchMedia(false, false, true);
    render(<ConsoleShell initialRoute="/" />);
    const toggle = screen.getByRole("switch", { name: "Keyboard / CV" });
    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Download PDF CV" })).toBeEnabled();
  });

  it("scrolls the terminal to the keypad selection before Enter, then scrolls long output", () => {
    mockMatchMedia(true, true);
    render(<ConsoleShell initialRoute="/" />);
    const log = screen.getByRole("log");
    const down = screen.getByRole("button", { name: "Navigation Keypad Down" });
    const contact = screen.getByRole("button", { name: "Contact" }).closest("li")!;
    log.scrollTo = vi.fn();
    vi.spyOn(log, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 100, 240, 150));
    vi.spyOn(contact, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 320, 240, 44));
    fireEvent.click(down);
    expect(log.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 167 }));
    fireEvent.click(screen.getByRole("button", { name: "Navigation Keypad Enter" }));
    expect(window.location.pathname).toBe("/contact");
    vi.mocked(log.scrollTo).mockClear();
    fireEvent.click(down);
    expect(log.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 120 }));
    const first = screen.getByRole("button", { name: "Portfolios" }).closest("li")!;
    vi.spyOn(first, "getBoundingClientRect").mockReturnValue(new DOMRect(0, -180, 240, 44));
    log.scrollTop = 500;
    fireEvent.click(screen.getByRole("button", { name: "Navigation Keypad Esc" }));
    expect(log.scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ top: 167 }));
  });

  it("uses portrait layout on mobile viewports without auto-focusing the prompt input", () => {
    mockMatchMedia(false, true);
    render(<ConsoleShell initialRoute="/" />);

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    expect(document.activeElement).not.toBe(input);

    fireEvent.click(screen.getByRole("main", { name: "CRT Screen" }));
    expect(document.activeElement).not.toBe(input);
  });

  it("navigates portfolios interactive picker via keypad and exits sub-menu on Esc", async () => {
    const user = userEvent.setup();
    render(<ConsoleShell initialRoute="/portfolios" />);

    const downKey = screen.getByRole("button", { name: "Navigation Keypad Down" });
    const enterKey = screen.getByRole("button", { name: "Navigation Keypad Enter" });
    const escKey = screen.getByRole("button", { name: "Navigation Keypad Esc" });

    await user.click(downKey);
    await user.click(enterKey);
    expect(window.location.pathname).toBe("/portfolios/pulse-cli-workbench");
    expect(
      screen.getByRole("heading", { name: "Pulse CLI Workbench" }),
    ).toBeInTheDocument();

    // Pressing Esc exits sub-menu and refocuses quick menu
    await user.click(escKey);
    await user.click(enterKey);
    expect(window.location.pathname).toBe("/portfolios");
  });
});
