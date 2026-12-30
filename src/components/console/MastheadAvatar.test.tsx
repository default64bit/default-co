import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AsciiObjectProps } from "@/components/canvasui/AsciiObject";
import { PROFILE } from "@/content/site";
import { createCoffeeMugModel, MUG_CAMERA_DIRECTION } from "./coffeeMugModel";
import { ConsoleShell } from "./ConsoleShell";
import { ASCII_MUG_FALLBACK, MastheadAvatar } from "./MastheadAvatar";

const useHasWebGL2Mock = vi.fn(() => true);

vi.mock("@/lib/webgl", () => ({
  useHasWebGL2: () => useHasWebGL2Mock(),
}));

describe("MastheadAvatar — 3D ASCII coffee mug with rising smoke", () => {
  afterEach(() => {
    useHasWebGL2Mock.mockReset();
    useHasWebGL2Mock.mockReturnValue(true);
  });

  it("renders the AsciiObject with the procedural 3D coffee mug model and orbit mouse controls when WebGL2 is available", () => {
    const renderer = vi.fn<(props: AsciiObjectProps) => null>(() => null);

    const { container } = render(
      <MastheadAvatar
        alt="Steaming 3D ASCII coffee mug"
        AsciiRenderer={renderer}
      />,
    );

    const figure = screen.getByRole("img", {
      name: "Steaming 3D ASCII coffee mug",
    });
    expect(figure).toHaveAttribute("data-renderer", "ascii");
    expect(figure).toHaveAttribute("title", "Drag to rotate 3D coffee mug");
    expect(container.querySelector("img")).toBeNull();
    expect(renderer).toHaveBeenCalledWith(
      expect.objectContaining({
        createModel: createCoffeeMugModel,
        ascii: true,
        orbit: true,
        zoom: false,
        background: "",
        cellSize: 4,
        roughness: -1,
        scale: 4,
        cameraDistance: 3.55,
        cameraDirection: MUG_CAMERA_DIRECTION,
      }),
      undefined,
    );
  });

  it("uses a tighter ASCII cell size on mobile layouts", () => {
    const renderer = vi.fn<(props: AsciiObjectProps) => null>(() => null);

    render(
      <MastheadAvatar
        alt="Steaming 3D ASCII coffee mug"
        isMobileLayout
        AsciiRenderer={renderer}
      />,
    );

    expect(renderer).toHaveBeenCalledWith(
      expect.objectContaining({
        cellSize: 3,
      }),
      undefined,
    );
  });

  it("falls back to static ASCII coffee mug art when WebGL2 is unavailable", () => {
    useHasWebGL2Mock.mockReturnValue(false);

    const { container } = render(
      <MastheadAvatar alt="Steaming 3D ASCII coffee mug" />,
    );

    const fallback = container.querySelector('[data-renderer="fallback"]');
    expect(fallback).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: "Steaming 3D ASCII coffee mug",
      }),
    ).toBe(fallback);
    expect(container.querySelector("img")).toBeNull();
    expect(fallback?.textContent).toBe(ASCII_MUG_FALLBACK);
  });

  it("falls back gracefully to the ASCII coffee mug if the WebGL renderer reports an error", () => {
    let loaded: AsciiObjectProps["onLoad"] = null;
    let capturedOnError: AsciiObjectProps["onError"] = null;
    const renderer = vi.fn<(props: AsciiObjectProps) => null>((props) => {
      loaded = props.onLoad;
      capturedOnError = props.onError;
      return null;
    });

    const { container } = render(
      <MastheadAvatar
        alt="Steaming 3D ASCII coffee mug"
        AsciiRenderer={renderer}
      />,
    );

    expect(container.querySelector('[data-renderer="ascii"]')).toBeInTheDocument();
    expect(container.querySelector("pre")?.textContent).toBe(ASCII_MUG_FALLBACK);
    act(() => loaded?.());
    expect(container.querySelector("pre")).toBeNull();

    act(() => {
      capturedOnError?.(new Error("WebGL error"));
    });

    const fallback = container.querySelector('[data-renderer="fallback"]');
    expect(fallback).toBeInTheDocument();
    expect(fallback?.textContent).toBe(ASCII_MUG_FALLBACK);
  });

  it("mounts the 3D ASCII coffee mug inside the page masthead next to the /Default title", () => {
    useHasWebGL2Mock.mockReturnValue(false);
    const { container } = render(<ConsoleShell initialRoute="/" />);

    const header = container.querySelector("header.masthead");
    expect(header).toBeInTheDocument();
    expect(header).toHaveTextContent(PROFILE.brand);
    expect(header).toHaveTextContent(PROFILE.role);
    expect(header?.querySelector("p i")).toBeNull();

    const avatar = header?.querySelector(".masthead-avatar");
    expect(avatar).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: "Steaming 3D ASCII coffee mug",
      }),
    ).toBeInTheDocument();
  });
});
