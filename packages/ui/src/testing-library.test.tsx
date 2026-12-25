// @vitest-environment happy-dom
import { Loader } from "@mantine/core";
import { useState } from "react";
import { describe, expect, it } from "vite-plus/test";

import { fireEvent, render, renderToHtml, screen } from "./testing-library.ts";

import treeLoader from "./theme/TreeLoader.module.css";

/** The app's own loader, which only its theme draws. */
const TREE = `.${treeLoader.root ?? "missing"}`;

/** A button that counts its clicks, which only work once it has hydrated. */
function Counter() {
  const [count, setCount] = useState(0);
  return <button type="button" onClick={() => setCount(count + 1)}>{`Clicked ${count}`}</button>;
}

describe("render", () => {
  it("draws in the app's theme, whose default loader is the swaying tree rather than Mantine's oval", () => {
    const { container } = render(<Loader />);
    expect(container.querySelector(TREE)).not.toBeNull();
  });

  it("keeps the theme across a rerender", () => {
    const { container, rerender } = render(<Loader size="sm" />);
    rerender(<Loader size="lg" />);
    expect(container.querySelector(TREE)).not.toBeNull();
  });
});

describe("renderToHtml", () => {
  it("hydrates under render without a mismatch, keeping the server's elements", () => {
    const container = document.createElement("div");
    container.innerHTML = renderToHtml(<Counter />);
    document.body.append(container);
    const button = container.querySelector("button");
    render(<Counter />, { container, hydrate: true });
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("button")).toBe(button);
    expect(button?.textContent).toBe("Clicked 1");
  });
});
