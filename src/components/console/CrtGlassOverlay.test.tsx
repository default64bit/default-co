import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ConsoleShell } from "./ConsoleShell";
import { CrtGlassOverlay, type CrtGlassOverlayProps } from "./CrtGlassOverlay";

vi.mock("@/lib/webgl", () => ({ useHasWebGL2: () => true }));

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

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

it("gives the signal its own glass profile and shared single-bulb origin without changing the primary CRT", () => {
  const overlay = vi.fn<(props: CrtGlassOverlayProps) => null>(() => null);
  render(<ConsoleShell initialRoute="/" CrtOverlay={overlay} />);
  const profiles = overlay.mock.calls.map(([props]) => props);
  expect(profiles).toContainEqual(
    expect.objectContaining({
      variant: "signal",
      power: "on",
      bulbOrigin: [expect.any(Number), expect.any(Number)],
    }),
  );
  expect(profiles).toContainEqual(
    expect.objectContaining({
      variant: "terminal",
      power: "on",
      bulbOrigin: [expect.any(Number), expect.any(Number)],
    }),
  );
});

it("never applies SVG displacement distortion over the primary CRT terminal text", () => {
  const originalResizeObserver = globalThis.ResizeObserver;
  const originalCss = window.CSS;
  class StubResizeObserver {
    observe() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = StubResizeObserver as unknown as typeof ResizeObserver;
  Object.defineProperty(window, "CSS", {
    configurable: true,
    value: { supports: vi.fn(() => true) },
  });
  Object.defineProperty(navigator, "userAgent", {
    configurable: true,
    value: "Mozilla/5.0 Chrome/130.0.0.0",
  });
  const toDataURL = vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AA==");
  const glMock = {
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    LINK_STATUS: 3,
    DITHER: 4,
    TRIANGLE_STRIP: 5,
    createProgram: () => ({}),
    createShader: () => ({}),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    attachShader: vi.fn(),
    deleteShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: () => true,
    useProgram: vi.fn(),
    disable: vi.fn(),
    getUniformLocation: () => ({}),
    uniform1i: vi.fn(),
    uniform1f: vi.fn(),
    uniform2f: vi.fn(),
    uniform3fv: vi.fn(),
    viewport: vi.fn(),
    drawArrays: vi.fn(),
    deleteProgram: vi.fn(),
  } as unknown as WebGL2RenderingContext;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(glMock);
  Object.defineProperty(HTMLCanvasElement.prototype, "clientWidth", { configurable: true, value: 800 });
  Object.defineProperty(HTMLCanvasElement.prototype, "clientHeight", { configurable: true, value: 500 });

  try {
    const { container } = render(
      <CrtGlassOverlay variant="terminal" power="on" theme="default" alertActive={false} reducedMotion={false} />,
    );

    const glass = container.querySelector(".crt-glass") as HTMLElement;
    expect(glass).toHaveAttribute("data-renderer", "shader");
    expect(glass.style.backdropFilter).toBe("");
    expect(container.querySelector("feDisplacementMap")).toBeNull();
    expect(toDataURL).not.toHaveBeenCalled();
  } finally {
    globalThis.ResizeObserver = originalResizeObserver;
    Object.defineProperty(window, "CSS", { configurable: true, value: originalCss });
  }
});

it("triggers delayed VHS tape bursts on the primary CRT Screen and returns to idle between bursts", () => {
  vi.useFakeTimers();
  const originalResizeObserver = globalThis.ResizeObserver;
  class StubResizeObserver {
    observe() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = StubResizeObserver as unknown as typeof ResizeObserver;

  const uniformValues = new Map<string, number>();
  const glMock = {
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    LINK_STATUS: 3,
    DITHER: 4,
    TRIANGLE_STRIP: 5,
    createProgram: () => ({}),
    createShader: () => ({}),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    attachShader: vi.fn(),
    deleteShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: () => true,
    useProgram: vi.fn(),
    disable: vi.fn(),
    getUniformLocation: (_program: unknown, name: string) => name,
    uniform1i: vi.fn(),
    uniform1f: vi.fn((location: string, value: number) => {
      uniformValues.set(location, value);
    }),
    uniform2f: vi.fn(),
    uniform3fv: vi.fn(),
    viewport: vi.fn(),
    drawArrays: vi.fn(),
    deleteProgram: vi.fn(),
  } as unknown as WebGL2RenderingContext;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(glMock);
  Object.defineProperty(HTMLCanvasElement.prototype, "clientWidth", { configurable: true, value: 800 });
  Object.defineProperty(HTMLCanvasElement.prototype, "clientHeight", { configurable: true, value: 500 });

  const vhsConfig = {
    initialDelayMinMs: 2_000,
    initialDelayMaxMs: 2_000,
    cooldownMinMs: 5_000,
    cooldownMaxMs: 5_000,
    burstMinMs: 1_000,
    burstMaxMs: 1_000,
    intensityMin: 0.72,
    intensityMax: 0.72,
  };

  try {
    const { container } = render(
      <div className="crt-screen-frame">
        <CrtGlassOverlay
          variant="terminal"
          power="on"
          theme="default"
          alertActive={false}
          reducedMotion={false}
          vhsConfig={vhsConfig}
          vhsRandom={() => 0.5}
        />
      </div>,
    );

    const screenFrame = container.querySelector(".crt-screen-frame") as HTMLElement;
    const glass = container.querySelector(".crt-glass") as HTMLElement;

    // Starts calm so initial reading is undisturbed.
    expect(glass).toHaveAttribute("data-vhs", "idle");
    expect(screenFrame).toHaveAttribute("data-vhs", "idle");
    expect(uniformValues.get("vhsIntensity")).toBe(0);

    // Still idle just before the random initial delay elapses.
    act(() => {
      vi.advanceTimersByTime(1_900);
    });
    expect(glass).toHaveAttribute("data-vhs", "idle");

    // Enters an active VHS burst after the delay.
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(glass).toHaveAttribute("data-vhs", "active");
    expect(screenFrame).toHaveAttribute("data-vhs", "active");
    expect(Number(screenFrame.style.getPropertyValue("--vhs-intensity"))).toBeGreaterThan(0);
    expect(screenFrame.style.getPropertyValue("--vhs-chroma")).toMatch(/px$/);
    expect(uniformValues.get("vhsIntensity") ?? 0).toBeGreaterThan(0);

    // Returns to idle once the burst duration ends, clearing inline DOM glitch styles.
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(glass).toHaveAttribute("data-vhs", "idle");
    expect(screenFrame).toHaveAttribute("data-vhs", "idle");
    expect(screenFrame.style.getPropertyValue("--vhs-intensity")).toBe("");
    expect(uniformValues.get("vhsIntensity")).toBe(0);

    // Remains quiet throughout the cooldown window before firing again.
    act(() => {
      vi.advanceTimersByTime(4_200);
    });
    expect(glass).toHaveAttribute("data-vhs", "idle");

    act(() => {
      vi.advanceTimersByTime(1_200);
    });
    expect(glass).toHaveAttribute("data-vhs", "active");
  } finally {
    globalThis.ResizeObserver = originalResizeObserver;
  }
});

it("keeps VHS disabled on Signal Monitor, under reduced motion, and immediately cancels on power-off", () => {
  vi.useFakeTimers();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

  const vhsConfig = {
    initialDelayMinMs: 1_000,
    initialDelayMaxMs: 1_000,
    cooldownMinMs: 2_000,
    cooldownMaxMs: 2_000,
    burstMinMs: 1_500,
    burstMaxMs: 1_500,
    intensityMin: 0.7,
    intensityMax: 0.7,
  };

  // Signal Monitor never activates VHS bursts.
  const signalView = render(
    <CrtGlassOverlay
      variant="signal"
      power="on"
      theme="default"
      alertActive={false}
      reducedMotion={false}
      vhsConfig={vhsConfig}
      vhsRandom={() => 0.5}
    />,
  );
  act(() => {
    vi.advanceTimersByTime(5_000);
  });
  expect(signalView.container.querySelector(".crt-glass")).toHaveAttribute("data-vhs", "idle");
  signalView.unmount();

  // Reduced motion never activates VHS bursts.
  const reducedView = render(
    <div className="crt-screen-frame">
      <CrtGlassOverlay
        variant="terminal"
        power="on"
        theme="default"
        alertActive={false}
        reducedMotion
        vhsConfig={vhsConfig}
        vhsRandom={() => 0.5}
      />
    </div>,
  );
  act(() => {
    vi.advanceTimersByTime(5_000);
  });
  expect(reducedView.container.querySelector(".crt-glass")).toHaveAttribute("data-vhs", "idle");
  reducedView.unmount();

  // Powering off immediately cancels an active burst (including CSS fallback mode).
  const powerView = render(
    <div className="crt-screen-frame">
      <CrtGlassOverlay
        variant="terminal"
        power="on"
        theme="default"
        alertActive={false}
        reducedMotion={false}
        vhsConfig={vhsConfig}
        vhsRandom={() => 0.5}
      />
    </div>,
  );
  const screenFrame = powerView.container.querySelector(".crt-screen-frame") as HTMLElement;
  const glass = powerView.container.querySelector(".crt-glass") as HTMLElement;

  act(() => {
    vi.advanceTimersByTime(1_300);
  });
  expect(glass).toHaveAttribute("data-vhs", "active");
  expect(screenFrame).toHaveAttribute("data-vhs", "active");

  powerView.rerender(
    <div className="crt-screen-frame">
      <CrtGlassOverlay
        variant="terminal"
        power="powering-off"
        theme="default"
        alertActive={false}
        reducedMotion={false}
        vhsConfig={vhsConfig}
        vhsRandom={() => 0.5}
      />
    </div>,
  );
  expect(glass).toHaveAttribute("data-vhs", "idle");
  expect(screenFrame).toHaveAttribute("data-vhs", "idle");
  expect(screenFrame.style.getPropertyValue("--vhs-intensity")).toBe("");
});

it("keeps the Signal Monitor glass reflection stationary without pointer tracking or drift", () => {
  const originalResizeObserver = globalThis.ResizeObserver;
  class StubResizeObserver {
    observe() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = StubResizeObserver as unknown as typeof ResizeObserver;

  const shaderSources: string[] = [];
  const uniformNames: string[] = [];
  const glMock = {
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    LINK_STATUS: 3,
    DITHER: 4,
    TRIANGLE_STRIP: 5,
    createProgram: () => ({}),
    createShader: () => ({}),
    shaderSource: vi.fn((_shader: unknown, source: string) => {
      shaderSources.push(source);
    }),
    compileShader: vi.fn(),
    attachShader: vi.fn(),
    deleteShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: () => true,
    useProgram: vi.fn(),
    disable: vi.fn(),
    getUniformLocation: (_program: unknown, name: string) => {
      uniformNames.push(name);
      return name;
    },
    uniform1i: vi.fn(),
    uniform1f: vi.fn(),
    uniform2f: vi.fn(),
    uniform3fv: vi.fn(),
    viewport: vi.fn(),
    drawArrays: vi.fn(),
    deleteProgram: vi.fn(),
  } as unknown as WebGL2RenderingContext;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(glMock);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AA==");
  Object.defineProperty(HTMLCanvasElement.prototype, "clientWidth", { configurable: true, value: 270 });
  Object.defineProperty(HTMLCanvasElement.prototype, "clientHeight", { configurable: true, value: 164 });

  try {
    const { container } = render(
      <div className="signal">
        <CrtGlassOverlay
          variant="signal"
          power="on"
          theme="default"
          alertActive={false}
          reducedMotion={false}
        />
      </div>,
    );

    const signalHost = container.querySelector(".signal") as HTMLElement;
    const drawCountBefore = (glMock.drawArrays as ReturnType<typeof vi.fn>).mock.calls.length;
    signalHost.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX: 200, clientY: 90 }));

    expect(uniformNames).not.toContain("parallax");
    expect(shaderSources.join("\n")).not.toContain("drift");
    expect((glMock.drawArrays as ReturnType<typeof vi.fn>).mock.calls.length).toBe(drawCountBefore);
  } finally {
    globalThis.ResizeObserver = originalResizeObserver;
  }
});
