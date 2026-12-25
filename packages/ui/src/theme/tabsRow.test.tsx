// @vitest-environment happy-dom
import { Tabs } from "@mantine/core";
import { describe, expect, it, vi } from "vite-plus/test";

import { fireEvent, render, screen } from "../testing-library.ts";

const PAGES = ["Harnesses", "Projects", "Storage"];

/** A row 200px wide holding tabs of 100px, side by side. */
function layOut() {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const at = PAGES.indexOf(this.textContent);
    return at === -1 ? new DOMRect(0, 0, 200, 40) : new DOMRect(at * 100, 0, 100, 40);
  });
  return vi.spyOn(Element.prototype, "scrollBy").mockImplementation(() => {});
}

function drawTabs(active: string) {
  render(
    <Tabs defaultValue={active}>
      <Tabs.List>
        {PAGES.map((page) => (
          <Tabs.Tab key={page} value={page}>
            {page}
          </Tabs.Tab>
        ))}
      </Tabs.List>
    </Tabs>,
  );
}

describe("a row of tabs", () => {
  it("opens with the active tab in view", () => {
    const scrolled = layOut();
    drawTabs("Storage");
    expect(scrolled).toHaveBeenCalledWith({ left: 150, behavior: "instant" });
  });

  it("brings a tab that's clicked to the middle, so the next one shows", () => {
    const scrolled = layOut();
    drawTabs("Harnesses");
    scrolled.mockClear();
    fireEvent.click(screen.getByRole("tab", { name: "Projects" }));
    expect(scrolled).toHaveBeenCalledWith({ left: 50, behavior: "smooth" });
  });
});
