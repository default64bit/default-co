import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConsoleShell } from "@/components/console/ConsoleShell";
import { HomeRouteView } from "@/components/console/RouteViews";

describe("ConsoleShell — Navigation, Bash Terminal & CLI Views", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("boots powered ON immediately with /Default header, interactive menu, and aria-live log", () => {
    render(<ConsoleShell initialRoute="/" />);

    expect(screen.getByRole("textbox", { name: /command prompt/i })).toBeInTheDocument();
    expect(screen.getByText("/Default")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /portfolios/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /work history/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /about/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /contact/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /help/i })).toBeInTheDocument();

    const liveLog = screen.getByRole("log", { name: /terminal history/i });
    expect(liveLog).toHaveAttribute("aria-live", "polite");
  });

  it("executes core bash commands, appends to Terminal History, and syncs URL path", async () => {
    const user = userEvent.setup();
    render(<ConsoleShell initialRoute="/" />);

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    await user.type(input, "about{Enter}");

    expect(window.location.pathname).toBe("/about");
    expect(screen.getByText(/DefaultOS 64-bit/i)).toBeInTheDocument();
    expect(screen.getByText(/TypeScript \/ JS/i)).toBeInTheDocument();

    await user.type(input, "work-history{Enter}");
    expect(window.location.pathname).toBe("/work-history");
    // Append-only: previous about output stays in Terminal History alongside work-history
    expect(screen.getByText(/DefaultOS 64-bit/i)).toBeInTheDocument();
    expect(screen.getByText(/Senior Frontend & Product Engineer/i)).toBeInTheDocument();

    await user.type(input, "portfolios{Enter}");
    expect(window.location.pathname).toBe("/portfolios");
    expect(screen.getByText("/Default Hardware Console")).toBeInTheDocument();

    await user.type(input, "portfolios default-console{Enter}");
    expect(window.location.pathname).toBe("/portfolios/default-console");
    expect(
      screen.getByText(/procedural Three\.js hardware console/i),
    ).toBeInTheDocument();

    await user.type(input, "contact{Enter}");
    expect(window.location.pathname).toBe("/contact");
    expect(screen.getByText("kasra@default.co")).toBeInTheDocument();
  });

  it("supports Tab autocomplete for command names and portfolio slugs", async () => {
    const user = userEvent.setup();
    render(<ConsoleShell initialRoute="/" />);

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    await user.type(input, "wo");
    await user.keyboard("{Tab}");
    expect(input).toHaveValue("work-history");

    await user.clear(input);
    await user.type(input, "portfolios pul");
    await user.keyboard("{Tab}");
    expect(input).toHaveValue("portfolios pulse-cli-workbench");
  });

  it("executes Easter-egg commands and reports unknown commands with error Signal Monitor state", async () => {
    const user = userEvent.setup();
    render(<ConsoleShell initialRoute="/" />);

    const input = screen.getByRole("textbox", { name: /command prompt/i });

    await user.type(input, "whoami{Enter}");
    expect(screen.getByText("default64bit")).toBeInTheDocument();

    await user.type(input, "ls{Enter}");
    expect(screen.getByText("readme.md")).toBeInTheDocument();

    await user.type(input, "cat readme.md{Enter}");
    expect(
      screen.getByText(/Welcome to the interactive hardware Console/i),
    ).toBeInTheDocument();

    await user.type(input, "sudo rm -rf /{Enter}");
    expect(screen.getByText(/permission denied/i)).toBeInTheDocument();

    await user.type(input, "neofetch{Enter}");
    expect(screen.getByText(/DefaultOS 64-bit/i)).toBeInTheDocument();

    await user.type(input, "help{Enter}");
    expect(screen.getByText("CORE COMMANDS")).toBeInTheDocument();

    await user.type(input, "totally-unknown-cmd{Enter}");
    expect(screen.getByText(/command not found/i)).toBeInTheDocument();
    expect(screen.getByText(/type "help"/i)).toBeInTheDocument();
    expect(screen.getByLabelText("Signal Monitor (error)")).toBeInTheDocument();
  });

  it("uses Up/Down for menu selection on home and cycles command history when not in a menu", async () => {
    const user = userEvent.setup();
    render(<ConsoleShell initialRoute="/" />);

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    await user.click(input);

    const firstSelectedLabel = screen.getByRole("button", { current: true }).textContent;
    await user.keyboard("{ArrowDown}");
    const secondSelectedLabel = screen.getByRole("button", { current: true }).textContent;
    expect(secondSelectedLabel).not.toBe(firstSelectedLabel);

    // Confirming executes the highlighted item (Contact -> /contact)
    await user.keyboard("{Enter}");
    expect(window.location.pathname).toBe("/contact");

    // On a non-menu route with empty prompt, ArrowUp recalls command history directly
    await user.type(input, "whoami{Enter}");
    await user.keyboard("{ArrowUp}");
    expect(input).toHaveValue("whoami");

    // Pressing Enter on an empty prompt after clear does NOT execute a hidden menu item
    await user.clear(input);
    await user.type(input, "clear{Enter}");
    await user.keyboard("{Enter}");
    expect(window.location.pathname).toBe("/");
  });

  it("clears Terminal History and resets URL to / via clear command and Ctrl+L", async () => {
    const user = userEvent.setup();
    render(<ConsoleShell initialRoute="/" />);

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    await user.type(input, "about{Enter}");
    expect(window.location.pathname).toBe("/about");
    expect(screen.getByText(/DefaultOS 64-bit/i)).toBeInTheDocument();

    await user.type(input, "clear{Enter}");
    expect(window.location.pathname).toBe("/");
    expect(screen.queryByText(/DefaultOS 64-bit/i)).not.toBeInTheDocument();

    await user.type(input, "work{Enter}");
    expect(window.location.pathname).toBe("/work-history");
    await user.keyboard("{Control>}l{/Control}");
    expect(window.location.pathname).toBe("/");
    expect(
      screen.queryByText(/Senior Frontend & Product Engineer/i),
    ).not.toBeInTheDocument();
  });

  it("scrolls the CRT Screen on PageUp and PageDown", async () => {
    const user = userEvent.setup();
    render(<ConsoleShell initialRoute="/" />);

    const log = screen.getByRole("log", { name: /terminal history/i });
    const scrollTo = vi.fn();
    Object.defineProperty(log, "clientHeight", { value: 300, configurable: true });
    Object.defineProperty(log, "scrollTop", { value: 400, writable: true });
    log.scrollTo = scrollTo;

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    await user.click(input);
    await user.keyboard("{PageUp}");
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 160 }));

    await user.keyboard("{PageDown}");
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 640 }));
  });

  it("cancels typed input on Esc and refocuses quick menu when input is empty", async () => {
    const user = userEvent.setup();
    render(<ConsoleShell initialRoute="/about" />);

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    await user.type(input, "partial-cmd");
    expect(input).toHaveValue("partial-cmd");

    await user.keyboard("{Escape}");
    expect(input).toHaveValue("");

    // Pressing Esc again on a non-menu route appends and refocuses the quick menu
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: /portfolios/i })).toBeInTheDocument();
  });

  it("copies email with feedback on the Contact view without any backend form", async () => {
    const user = userEvent.setup();
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);
    render(<ConsoleShell initialRoute="/contact" />);

    await user.click(screen.getByRole("button", { name: /copy email/i }));

    expect(writeText).toHaveBeenCalledWith("kasra@default.co");
    expect(screen.getByText("✓ Copied!")).toBeInTheDocument();
  });

  it("scrolls back to the initial SSR entry on browser Back without duplicating it, and appends cleared routes", async () => {
    const user = userEvent.setup();
    render(
      <ConsoleShell initialRoute="/">
        <HomeRouteView />
      </ConsoleShell>,
    );

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    await user.type(input, "about{Enter}");
    expect(window.location.pathname).toBe("/about");

    // Browser Back to "/" should reuse the initial SSR Home menu rather than appending a second menu
    window.history.replaceState(null, "", "/");
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(screen.getAllByText("Quick Commands (↑/↓ + Enter or Click)")).toHaveLength(1);

    // After clear, popstate to /work-history appends work-history cleanly
    await user.type(input, "clear{Enter}");
    window.history.replaceState(null, "", "/work-history");
    window.dispatchEvent(new PopStateEvent("popstate"));

    const log = screen.getByRole("log", { name: /terminal history/i });
    expect(
      await within(log).findByText(/Senior Frontend & Product Engineer/i),
    ).toBeInTheDocument();
  });

  it("keeps the custom caret active while typing, shows inline ghost completion, and offers clickable command discovery", async () => {
    const user = userEvent.setup();
    const { container } = render(<ConsoleShell initialRoute="/" />);

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    expect(container.querySelector(".cli-caret")).toBeInTheDocument();

    // Custom caret stays mounted while typing (never reverts to native browser caret)
    await user.type(input, "wo");
    expect(container.querySelector(".cli-caret")).toBeInTheDocument();
    expect(container.querySelector(".cli-mirror-text")?.textContent).toBe("wo");
    expect(container.querySelector(".cli-ghost")?.textContent).toBe("rk-history");

    // Clicking the Tab chip autocompletes the command
    await user.click(screen.getByRole("button", { name: /autocomplete command/i }));
    expect(input).toHaveValue("work-history");

    // Clear input and open the guided Commands drawer for non-tech-savvy users
    await user.clear(input);
    await user.click(screen.getByRole("button", { name: /toggle command suggestions/i }));
    const listbox = screen.getByRole("listbox", { name: /suggested commands/i });
    const aboutOption = within(listbox)
      .getAllByRole("option")
      .find((opt) => opt.textContent?.includes("about"));
    expect(aboutOption).toBeDefined();
    await user.click(aboutOption!);

    expect(window.location.pathname).toBe("/about");
    expect(screen.getByText(/DefaultOS 64-bit/i)).toBeInTheDocument();

    // Top bar semantic navigation links allow one-click browsing across routes
    const nav = screen.getByRole("navigation", { name: /console navigation/i });
    await user.click(within(nav).getByRole("link", { name: "Contact" }));
    expect(window.location.pathname).toBe("/contact");
    expect(screen.getByText("kasra@default.co")).toBeInTheDocument();
  });
});
