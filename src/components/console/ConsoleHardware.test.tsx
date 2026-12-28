import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConsoleShell } from "@/components/console/ConsoleShell";
import { CONTACT, PROFILE } from "@/content/site";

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

    const upButton = screen.getByRole("button", { name: /navigation keypad up/i });
    const enterButton = screen.getByRole("button", { name: /navigation keypad enter/i });
    const clearButton = screen.getByRole("button", { name: /navigation keypad clear/i });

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

  it("enforces 2-step Safety Cover -> Alert Beacon -> Power Switch shutdown and skippable Boot Sequence", () => {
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

    const root = document.querySelector("[data-console-root='true']")!;
    const safetyCover = screen.getByRole("button", { name: /toggle safety cover/i });
    const powerSwitch = screen.getByRole("button", { name: /toggle power switch/i });

    // Power Switch must NOT turn off while Safety Cover is closed
    fireEvent.click(powerSwitch);
    expect(root).toHaveAttribute("data-power", "on");
    expect(root).toHaveAttribute("data-alert-beacon", "inactive");

    // Open Safety Cover -> Alert Beacon activates
    fireEvent.click(safetyCover);
    expect(onSafetyCoverToggle).toHaveBeenCalledWith(true);
    expect(root).toHaveAttribute("data-alert-beacon", "active");

    // Flip Power Switch OFF -> powering-off -> off, auto-closes Safety Cover & dims Signal Monitor
    fireEvent.click(powerSwitch);
    expect(onSwitchToggle).toHaveBeenCalledWith("powering-off");
    expect(root).toHaveAttribute("data-power", "powering-off");
    expect(screen.getByTestId("crt-powering-off")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(root).toHaveAttribute("data-power", "off");
    expect(screen.getByTestId("crt-powered-off")).toBeInTheDocument();
    expect(screen.getByLabelText(/signal monitor/i)).toHaveAttribute(
      "data-signal-mode",
      "off",
    );

    // Terminal input is removed/ignored while powered off
    expect(screen.queryByRole("textbox", { name: /command prompt/i })).not.toBeInTheDocument();

    // Safety Cover auto-closes after a beat
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(root).toHaveAttribute("data-alert-beacon", "inactive");

    // Re-open Safety Cover and toggle Power Switch back ON -> Boot Sequence
    fireEvent.click(safetyCover);
    fireEvent.click(powerSwitch);
    expect(root).toHaveAttribute("data-power", "booting");
    expect(screen.getByLabelText(/signal monitor/i)).toHaveAttribute(
      "data-signal-mode",
      "booting",
    );
    expect(screen.getByTestId("boot-sequence")).toHaveAttribute(
      "data-boot-phase",
      "loading",
    );

    // Advance through loading -> liftoff -> logo -> on
    act(() => {
      vi.advanceTimersByTime(650);
    });
    expect(screen.getByTestId("boot-sequence")).toHaveAttribute(
      "data-boot-phase",
      "liftoff",
    );

    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(screen.getByTestId("boot-sequence")).toHaveAttribute(
      "data-boot-phase",
      "logo",
    );
    expect(onBootLogoChime).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(1100);
    });
    expect(root).toHaveAttribute("data-power", "on");
    expect(screen.getByRole("textbox", { name: /command prompt/i })).toBeInTheDocument();
  });

  it("runs skippable Boot Sequence via reboot command", async () => {
    const user = userEvent.setup();
    render(<ConsoleShell initialRoute="/" />);

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    await user.type(input, "reboot{Enter}");

    const root = document.querySelector("[data-console-root='true']")!;
    expect(root).toHaveAttribute("data-power", "booting");

    // Pressing Escape skips Boot Sequence immediately back to powered-on menu
    await user.keyboard("{Escape}");
    expect(root).toHaveAttribute("data-power", "on");
    expect(screen.getByRole("textbox", { name: /command prompt/i })).toBeInTheDocument();
  });

  it("runs Thermal Printer lifecycle, guards duplicate clicks, and works via cv command", () => {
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

    const printerGroup = screen.getByRole("group", { name: /thermal printer/i });
    const downloadBtn = screen.getByRole("button", { name: /download pdf cv/i });

    expect(printerGroup).toHaveAttribute("data-printer-state", "ready");

    fireEvent.click(downloadBtn);
    expect(onDownloadCv).toHaveBeenCalledTimes(1);
    expect(onDownloadCv).toHaveBeenCalledWith(PROFILE.cvPath, PROFILE.cvFileName);
    expect(onPrinterFeed).toHaveBeenCalledTimes(1);
    expect(printerGroup).toHaveAttribute("data-printer-state", "printing");
    expect(screen.getByLabelText(/signal monitor/i)).toHaveAttribute(
      "data-signal-mode",
      "printing",
    );

    // Duplicate clicks while printing are ignored
    fireEvent.click(downloadBtn);
    fireEvent.click(downloadBtn);
    expect(onDownloadCv).toHaveBeenCalledTimes(1);

    // Printing -> printed -> dropping -> ready
    act(() => {
      vi.advanceTimersByTime(1250);
    });
    expect(printerGroup).toHaveAttribute("data-printer-state", "printed");
    expect(screen.getByLabelText(/signal monitor/i)).toHaveAttribute(
      "data-signal-mode",
      "printed",
    );

    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(printerGroup).toHaveAttribute("data-printer-state", "dropping");
    expect(onPrinterDrop).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(printerGroup).toHaveAttribute("data-printer-state", "ready");

    // Also triggered via terminal `cv` command
    const input = screen.getByRole("textbox", { name: /command prompt/i });
    fireEvent.change(input, { target: { value: "cv" } });
    fireEvent.submit(input.closest("form")!);
    expect(onDownloadCv).toHaveBeenCalledTimes(2);
    expect(printerGroup).toHaveAttribute("data-printer-state", "printing");
  });

  it("wires Social Deck links with external targets, mailto, and Chassis Recoil", () => {
    render(<ConsoleShell initialRoute="/" />);

    const root = document.querySelector("[data-console-root='true']")!;
    const github = screen.getByRole("link", { name: /social deck github/i });
    const linkedin = screen.getByRole("link", { name: /social deck linkedin/i });
    const email = screen.getByRole("link", { name: /social deck email/i });

    expect(github).toHaveAttribute("href", CONTACT.githubUrl);
    expect(github).toHaveAttribute("target", "_blank");
    expect(github).toHaveAttribute("rel", "noopener noreferrer");

    expect(linkedin).toHaveAttribute("href", CONTACT.linkedinUrl);
    expect(linkedin).toHaveAttribute("target", "_blank");

    expect(email).toHaveAttribute("href", `mailto:${CONTACT.email}`);

    const seqBefore = Number(root.getAttribute("data-recoil-seq"));
    fireEvent.click(github);
    expect(Number(root.getAttribute("data-recoil-seq"))).toBe(seqBefore + 1);
  });

  it("persists Text-Size Wheel step and CRT theme in localStorage across reloads", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<ConsoleShell initialRoute="/" />);

    const root = document.querySelector("[data-console-root='true']")!;
    expect(root).toHaveAttribute("data-text-size", "1");
    expect(root).toHaveAttribute("data-crt-theme", "default");

    await user.click(screen.getByRole("button", { name: /increase text size/i }));
    expect(root).toHaveAttribute("data-text-size", "2");

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    await user.type(input, "theme amber{Enter}");
    expect(root).toHaveAttribute("data-crt-theme", "amber");

    unmount();

    // Fresh mount restores persisted preferences and still boots powered ON
    render(<ConsoleShell initialRoute="/" />);
    const remountedRoot = document.querySelector("[data-console-root='true']")!;
    expect(remountedRoot).toHaveAttribute("data-text-size", "2");
    expect(remountedRoot).toHaveAttribute("data-crt-theme", "amber");
    expect(remountedRoot).toHaveAttribute("data-power", "on");
  });

  it("triggers click-only Chassis Recoil and produces zero tilt on mouse hover", () => {
    render(<ConsoleShell initialRoute="/" />);

    const root = document.querySelector("[data-console-root='true']")!;
    expect(root).toHaveAttribute("data-recoil-seq", "0");
    expect(root).toHaveAttribute("data-recoil-rx", "0");
    expect(root).toHaveAttribute("data-recoil-ry", "0");

    // Hovering / moving mouse across the Console must cause ZERO tilt
    fireEvent.mouseEnter(root);
    fireEvent.mouseMove(root, { clientX: 600, clientY: 200 });
    fireEvent.mouseMove(root, { clientX: 50, clientY: 500 });
    expect(root).toHaveAttribute("data-recoil-seq", "0");
    expect(root).toHaveAttribute("data-recoil-rx", "0");
    expect(root).toHaveAttribute("data-recoil-ry", "0");

    // Clicking a hardware key triggers directional recoil
    fireEvent.click(screen.getByRole("button", { name: /navigation keypad enter/i }));
    expect(Number(root.getAttribute("data-recoil-seq"))).toBe(1);
    expect(Number(root.getAttribute("data-recoil-ry"))).not.toBe(0);
  });

  it("suppresses Chassis Recoil impulses when prefers-reduced-motion is enabled", () => {
    mockMatchMedia(true, false);
    render(<ConsoleShell initialRoute="/" />);

    const root = document.querySelector("[data-console-root='true']")!;
    expect(root).toHaveAttribute("data-reduced-motion", "true");

    fireEvent.click(screen.getByRole("button", { name: /navigation keypad enter/i }));
    expect(root).toHaveAttribute("data-recoil-seq", "0");
  });

  it("uses portrait layout on mobile viewports without auto-focusing the prompt input", () => {
    mockMatchMedia(false, true);
    render(<ConsoleShell initialRoute="/" />);

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    expect(document.activeElement).not.toBe(input);

    // Tapping the CRT container on mobile should not hijack focus to open the OS keyboard
    const crt = screen.getByRole("main", { name: /crt screen/i });
    fireEvent.click(crt);
    expect(document.activeElement).not.toBe(input);
  });

  it("navigates portfolios interactive picker via keypad and exits sub-menu on Esc", async () => {
    const user = userEvent.setup();
    render(<ConsoleShell initialRoute="/portfolios" />);

    const downKey = screen.getByRole("button", { name: /navigation keypad down/i });
    const enterKey = screen.getByRole("button", { name: /navigation keypad enter/i });
    const escKey = screen.getByRole("button", { name: /navigation keypad esc/i });

    // Move to second portfolio project and press Enter
    await user.click(downKey);
    await user.click(enterKey);
    expect(window.location.pathname).toBe("/portfolios/pulse-cli-workbench");
    expect(
      screen.getByRole("heading", { name: /Pulse CLI Workbench/i }),
    ).toBeInTheDocument();

    // Pressing Esc exits portfolio sub-menu and refocuses quick menu (Enter now runs first menu item: portfolios)
    await user.click(escKey);
    await user.click(enterKey);
    expect(window.location.pathname).toBe("/portfolios");
  });
});
