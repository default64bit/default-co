import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConsoleShell } from "@/components/console/ConsoleShell";
import { PORTFOLIOS } from "@/content/site";

describe("ConsoleShell — Navigation, Bash Terminal & CLI Views", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("boots powered ON immediately with /Default header, interactive menu, and prompt ready", () => {
    render(<ConsoleShell initialRoute="/" />);

    expect(screen.getByRole("textbox", { name: /command prompt/i })).toBeInTheDocument();
    expect(screen.getByText(/\/Default/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /portfolios/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /work history/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /about/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /contact/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /help/i })).toBeInTheDocument();

    // Accessible aria-live region for terminal output announcements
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
    expect(screen.getByText(PORTFOLIOS[0].title)).toBeInTheDocument();

    await user.type(input, `portfolios ${PORTFOLIOS[0].slug}{Enter}`);
    expect(window.location.pathname).toBe(`/portfolios/${PORTFOLIOS[0].slug}`);
    expect(screen.getByText(PORTFOLIOS[0].summary)).toBeInTheDocument();

    await user.type(input, "contact{Enter}");
    expect(window.location.pathname).toBe("/contact");
    expect(screen.getByText(/kasra@default\.co/i)).toBeInTheDocument();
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

  it("handles Easter-egg commands and shows clear CLI error + error Signal Monitor mode on unknown commands", async () => {
    const user = userEvent.setup();
    render(<ConsoleShell initialRoute="/" />);

    const input = screen.getByRole("textbox", { name: /command prompt/i });

    await user.type(input, "whoami{Enter}");
    expect(screen.getByText(/default64bit/i)).toBeInTheDocument();

    await user.type(input, "ls{Enter}");
    expect(screen.getByText(/readme\.md/i)).toBeInTheDocument();

    await user.type(input, "cat readme.md{Enter}");
    expect(screen.getByText(/Welcome to the interactive hardware Console/i)).toBeInTheDocument();

    await user.type(input, "sudo rm -rf /{Enter}");
    expect(screen.getByText(/permission denied|nice try/i)).toBeInTheDocument();

    await user.type(input, "neofetch{Enter}");
    expect(screen.getAllByText(/DefaultOS 64-bit/i).length).toBeGreaterThanOrEqual(1);

    await user.type(input, "help{Enter}");
    expect(screen.getByText(/CORE COMMANDS/i)).toBeInTheDocument();

    await user.type(input, "totally-unknown-cmd{Enter}");
    expect(screen.getByText(/command not found/i)).toBeInTheDocument();
    expect(screen.getByText(/type ['`"]?help['`"]?/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/signal monitor/i)).toHaveAttribute(
      "data-signal-mode",
      "error",
    );
  });

  it("uses Up/Down to move menu selection when prompt is empty and cycles command history when typing", async () => {
    const user = userEvent.setup();
    render(<ConsoleShell initialRoute="/" />);

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    await user.click(input);

    // Initial menu selection starts on first item (Portfolios -> index 0) or Contact; moving Down changes selected menu item
    const getSelectedMenu = () =>
      screen.getByRole("button", { current: true });

    const firstSelectedLabel = getSelectedMenu().textContent;
    await user.keyboard("{ArrowDown}");
    const secondSelectedLabel = getSelectedMenu().textContent;
    expect(secondSelectedLabel).not.toBe(firstSelectedLabel);

    // Pressing Enter executes the highlighted menu item
    await user.keyboard("{Enter}");
    expect(window.location.pathname).not.toBe("/");

    // Now run another command and type a character or press ArrowUp after typing to cycle bash history
    await user.type(input, "whoami{Enter}");
    await user.type(input, "a");
    await user.keyboard("{ArrowUp}");
    expect(input).toHaveValue("whoami");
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

    // Also via Ctrl+L
    await user.type(input, "work{Enter}");
    expect(window.location.pathname).toBe("/work-history");
    await user.keyboard("{Control>}l{/Control}");
    expect(window.location.pathname).toBe("/");
    expect(screen.queryByText(/Senior Frontend & Product Engineer/i)).not.toBeInTheDocument();
  });

  it("cancels typed input and exits interactive sub-menu on Esc", async () => {
    const user = userEvent.setup();
    render(<ConsoleShell initialRoute="/" />);

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    await user.type(input, "partial-cmd");
    expect(input).toHaveValue("partial-cmd");

    await user.keyboard("{Escape}");
    expect(input).toHaveValue("");
  });

  it("copies email with feedback on the Contact view without any backend form", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    render(<ConsoleShell initialRoute="/contact" />);

    const copyButton = screen.getByRole("button", { name: /copy email/i });
    await user.click(copyButton);

    expect(writeText).toHaveBeenCalledWith("kasra@default.co");
    expect(screen.getByText(/Copied!/i)).toBeInTheDocument();
  });

  it("syncs browser Back/Forward popstate by keeping or appending the route entry", async () => {
    const user = userEvent.setup();
    render(<ConsoleShell initialRoute="/" />);

    const input = screen.getByRole("textbox", { name: /command prompt/i });
    await user.type(input, "about{Enter}");
    expect(window.location.pathname).toBe("/about");

    // Simulate clearing history and navigating back to /work-history via popstate
    await user.type(input, "clear{Enter}");
    window.history.replaceState(null, "", "/work-history");
    window.dispatchEvent(new PopStateEvent("popstate"));

    const log = screen.getByRole("log", { name: /terminal history/i });
    expect(
      await within(log).findByText(/Senior Frontend & Product Engineer/i),
    ).toBeInTheDocument();
  });
});
