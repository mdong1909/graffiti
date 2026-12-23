import { act } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { StatusDotOn } from "./StatusDot.tsx";
// @vitest-environment happy-dom
import { render, screen } from "./testing-library.ts";

/** A photo with a dot on its corner, shown or hidden. */
function photoWithDot(hidden: boolean) {
  return (
    <StatusDotOn color="teal" avatar={24} hidden={hidden}>
      <img alt="Namey McFakerson" src="data:," />
    </StatusDotOn>
  );
}

describe("StatusDotOn", () => {
  it("keeps its child mounted as the dot comes and goes, so a photo isn't fetched again", () => {
    const { rerender } = render(photoWithDot(true));
    const photo = screen.getByAltText("Namey McFakerson");
    rerender(photoWithDot(false));
    expect(screen.getByAltText("Namey McFakerson")).toBe(photo);
    rerender(photoWithDot(true));
    expect(screen.getByAltText("Namey McFakerson")).toBe(photo);
  });

  it("draws the dot only while it isn't hidden", () => {
    const { container, rerender } = render(photoWithDot(true));
    expect(container.querySelector(".mantine-Indicator-indicator")).toBeNull();
    rerender(photoWithDot(false));
    expect(container.querySelector(".mantine-Indicator-indicator")).not.toBeNull();
  });

  it("is decorative and out of the tab order without a tip", () => {
    const { container } = render(photoWithDot(false));
    expect(container.querySelector("[tabindex]")).toBeNull();
    expect(screen.queryByRole("img", { name: "Online" })).toBeNull();
  });

  it("names the dot in a tip on focus, and is in the tab order, with one", () => {
    vi.useFakeTimers();
    render(
      <StatusDotOn color="teal" avatar={80} tip="Online">
        <img alt="Namey McFakerson" src="data:," />
      </StatusDotOn>,
    );
    const dot = screen.getByRole("img", { name: "Online" });
    expect(dot.tabIndex).toBe(0);
    act(() => {
      dot.focus();
    });
    // The tip waits a moment, so a pointer passing over doesn't flash it.
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByRole("tooltip").textContent).toBe("Online");
    vi.useRealTimers();
  });
});
