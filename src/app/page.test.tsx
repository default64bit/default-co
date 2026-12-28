import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HomePage from "./page";

describe("Home page", () => {
  it("renders the /Default primary heading and quick command menu", () => {
    render(<HomePage />);
    expect(screen.getByRole("heading", { level: 1, name: "/Default" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /portfolios/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /work history/i })).toBeInTheDocument();
  });
});
