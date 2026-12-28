import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ConsoleShell,
  type ConsoleHardwareState,
} from "@/components/console/ConsoleShell";

function mockMatchMedia(reducedMotion: boolean, isMobile = false) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("prefers-reduced-motion")
        ? reducedMotion
        : query.includes("max-width")
          ? isMobile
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
      vi.advanceTimersByTime(1250);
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

  it("wires Social Deck links with external targets, mailto, and Chassis Recoil", () => {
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
