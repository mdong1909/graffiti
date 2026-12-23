// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vite-plus/test";

import { GraffitiMark } from "./GraffitiMark.tsx";
import { fireEvent, render, screen } from "./testing-library.ts";

const renderInLink = (swayOnHover: boolean) => {
  render(
    <a href="/">
      <GraffitiMark label="Graffiti" swayOnHover={swayOnHover} />
    </a>,
  );

  return { link: screen.getByRole("link"), mark: screen.getByRole("img", { name: "Graffiti" }) };
};

const enter = (element: Element, pointerType: "mouse" | "touch") =>
  fireEvent(element, new PointerEvent("pointerenter", { pointerType }));

describe("GraffitiMark", () => {
  afterEach(() => {
    delete document.documentElement.dataset.graffitiMotion;
  });

  it("sways when a mouse comes over the link it's in, and can again once that ends", () => {
    const { link, mark } = renderInLink(true);

    enter(link, "mouse");
    expect(mark.hasAttribute("data-swaying")).toBe(true);

    fireEvent.animationEnd(mark);
    expect(mark.hasAttribute("data-swaying")).toBe(false);

    enter(link, "mouse");
    expect(mark.hasAttribute("data-swaying")).toBe(true);
  });

  it("stays still for a touch and with motion reduced", () => {
    const { link, mark } = renderInLink(true);

    enter(link, "touch");
    expect(mark.hasAttribute("data-swaying")).toBe(false);

    document.documentElement.dataset.graffitiMotion = "reduce";
    enter(link, "mouse");
    expect(mark.hasAttribute("data-swaying")).toBe(false);
  });

  it("stays still unless it's asked to sway", () => {
    const { link, mark } = renderInLink(false);

    enter(link, "mouse");
    expect(mark.hasAttribute("data-swaying")).toBe(false);
  });
});
