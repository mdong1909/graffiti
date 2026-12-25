// @vitest-environment happy-dom
import { act } from "react";
import { expect, it, vi } from "vite-plus/test";

import { ConversationBars } from "./ConversationBars.tsx";
import { fireEvent, render, screen } from "./testing-library.ts";

const BARS = ["Fix it", "And the rest?", "Write it up"].map((label, at) => ({
  id: `message-${at}`,
  href: `#message-${at}`,
  label,
}));

const rest = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

const focused = () => document.activeElement?.getAttribute("aria-label");

it("is one stop for Tab, at the message being read, and the arrow keys move from there", () => {
  render(
    <ConversationBars
      bars={BARS}
      current="message-1"
      card={(id) => `Card of ${id}`}
      label="Messages"
    />,
  );
  const stops = screen.getAllByRole("link").filter((bar) => bar.tabIndex === 0);
  expect(stops.map((bar) => bar.getAttribute("aria-label"))).toEqual(["And the rest?"]);
  expect(stops[0]?.getAttribute("aria-current")).toBe("true");

  act(() => stops[0]?.focus());
  expect(screen.getByText("Card of message-1")).toBeTruthy();
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "ArrowDown" });
  expect(focused()).toBe("Write it up");
  expect(screen.getByText("Card of message-2")).toBeTruthy();
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "ArrowDown" });
  expect(focused()).toBe("Write it up");
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "Home" });
  expect(focused()).toBe("Fix it");
});

it("keeps the bar of the message being read in the middle of what shows, as it moves", () => {
  // happy-dom lays nothing out.
  const sizes = { clientHeight: 350, scrollHeight: 5600, offsetHeight: 14 };
  const restore = Object.entries(sizes).map(([name, value]) => {
    const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, name);
    Object.defineProperty(HTMLElement.prototype, name, { configurable: true, value });
    return () =>
      own
        ? Object.defineProperty(HTMLElement.prototype, name, own)
        : Reflect.deleteProperty(HTMLElement.prototype, name);
  });
  const many = Array.from({ length: 400 }, (_, at) => ({
    id: `m-${at}`,
    href: "#",
    label: `${at}`,
  }));
  const drawn = (current: string | null) => (
    <ConversationBars bars={many} current={current} card={() => null} label="Messages" />
  );
  const { container, rerender } = render(drawn(null));
  const list = container.querySelector("nav > div");

  // At the end until the reader's place is known.
  expect(list?.scrollTop).toBe(5600);
  expect(list?.hasAttribute("data-above")).toBe(true);
  Object.defineProperty(screen.getByRole("link", { name: "120" }), "offsetTop", { value: 1680 });
  rerender(drawn("m-120"));
  expect(list?.scrollTop).toBe(1680 - 168);
  expect(list?.hasAttribute("data-below")).toBe(true);
  for (const put of restore) {
    put();
  }
});

it("shows what a bar goes to while it's pointed at", () => {
  render(
    <ConversationBars bars={BARS} current={null} card={(id) => `Card of ${id}`} label="Messages" />,
  );
  fireEvent.mouseOver(screen.getByRole("link", { name: "Fix it" }));
  expect(screen.getByText("Card of message-0")).toBeTruthy();
  fireEvent.mouseLeave(screen.getByRole("navigation"));
  expect(screen.queryByText("Card of message-0")).toBeNull();
});

it("says which bar someone rests on, by the pointer or the keyboard, and none they pass over", () => {
  vi.useFakeTimers();
  const onRest = vi.fn<(id: string) => void>();
  render(
    <ConversationBars
      bars={BARS}
      current={null}
      card={() => null}
      onRest={onRest}
      label="Messages"
    />,
  );
  for (const name of ["Fix it", "And the rest?", "Write it up"]) {
    fireEvent.mouseOver(screen.getByRole("link", { name }));
    rest(40);
  }
  expect(onRest).not.toHaveBeenCalled();
  rest(200);
  expect(onRest.mock.calls).toEqual([["message-2"]]);

  act(() => screen.getByRole("link", { name: "Fix it" }).focus());
  rest(200);
  expect(onRest).toHaveBeenLastCalledWith("message-0");
  vi.useRealTimers();
});
