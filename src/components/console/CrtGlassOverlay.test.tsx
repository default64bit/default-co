import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ConsoleShell } from "./ConsoleShell";
import { CrtGlassOverlay, type CrtGlassOverlayProps } from "./CrtGlassOverlay";

vi.mock("@/lib/webgl", () => ({ useHasWebGL2: () => true }));

afterEach(() => vi.restoreAllMocks());

it("leaves the CRT usable with CSS glass when a WebGL context cannot be allocated", () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  render(<ConsoleShell initialRoute="/" CrtOverlay={CrtGlassOverlay} />);
  const crt = screen.getByRole("main", { name: "CRT Screen" });
  expect(crt.querySelector('[data-renderer="css"]')).toHaveAttribute("aria-hidden", "true");
  const signal = screen.getByLabelText("Signal Monitor (idle)");
  expect(signal.querySelector('[data-renderer="css"]')).toHaveAttribute("aria-hidden", "true");
  expect(signal.querySelector("canvas")).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Command prompt" })).toBeEnabled();
  expect(screen.getByRole("button", { name: "Portfolios" })).toBeVisible();
});

it("uses static glass without allocating a lens under reduced motion", () => {
  const context = vi.spyOn(HTMLCanvasElement.prototype, "getContext");
  const { container } = render(
    <CrtGlassOverlay power="on" theme="amber" alertActive reducedMotion />,
  );
  expect(container.querySelector('[data-renderer="css"]')).toHaveAttribute("aria-hidden", "true");
  expect(context).not.toHaveBeenCalled();
});

it("gives the signal its own glass profile without changing the primary CRT", () => {
  const overlay = vi.fn<(props: CrtGlassOverlayProps) => null>(() => null);
  render(<ConsoleShell initialRoute="/" CrtOverlay={overlay} />);
  const profiles = overlay.mock.calls.map(([props]) => props);
  expect(profiles).toContainEqual(expect.objectContaining({ variant: "signal", power: "on" }));
  expect(profiles).toContainEqual(expect.objectContaining({ variant: "terminal", power: "on" }));
});
