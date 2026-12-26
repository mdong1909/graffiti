import { describe, expect, it, vi } from "vite-plus/test";

import { defineShortcut, defineShortcutGroup } from "./define.ts";
import { createShortcutRuntime, HOLD_MS } from "./runtime.ts";
import type { ShortcutKeyEvent } from "./runtime.ts";

const HELP = defineShortcut({
  id: "help",
  keys: "?",
  does: "Help",
  group: defineShortcutGroup({
    id: "anywhere",
    label: "Anywhere",
    icon: () => null,
    color: "gray",
    where: "anywhere",
  }),
});

const NOWHERE = { target: null, layer: null, now: 0 };

const press = (event: Partial<ShortcutKeyEvent> = {}): ShortcutKeyEvent => ({
  key: "?",
  code: "Slash",
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: true,
  repeat: false,
  isComposing: false,
  defaultPrevented: false,
  preventDefault: () => {},
  ...event,
});

const bindHelp = () => {
  vi.useFakeTimers();

  const runtime = createShortcutRuntime();
  const calls: Array<string> = [];

  const unbind = runtime.bind({
    shortcut: HELP,
    run: () => {
      calls.push("run");
    },
    hold: (held) => calls.push(held ? "held" : "let go"),
    since: 0,
  });

  return { runtime, calls, unbind };
};

describe("a shortcut with a hold", () => {
  it("runs on a tap once the key is let go, even when Shift is let go first", () => {
    const { runtime, calls } = bindHelp();

    runtime.keyDown(press(), NOWHERE);
    expect(calls).toEqual([]);

    runtime.keyUp({ key: "Shift", code: "ShiftLeft" }, NOWHERE);
    runtime.keyUp({ key: "/", code: "Slash" }, NOWHERE);
    vi.advanceTimersByTime(HOLD_MS);
    expect(calls).toEqual(["run"]);
  });

  it("only holds while the key is kept down, whatever it repeats", () => {
    const { runtime, calls } = bindHelp();

    runtime.keyDown(press(), NOWHERE);
    vi.advanceTimersByTime(HOLD_MS);
    runtime.keyDown(press({ repeat: true }), NOWHERE);
    expect(calls).toEqual(["held"]);

    runtime.keyUp({ key: "?", code: "Slash" }, NOWHERE);
    expect(calls).toEqual(["held", "let go"]);
  });

  it("lets go when the window loses focus or the page that bound it goes", () => {
    const { runtime, calls, unbind } = bindHelp();

    runtime.keyDown(press(), NOWHERE);
    vi.advanceTimersByTime(HOLD_MS);
    runtime.reset();
    expect(calls).toEqual(["held", "let go"]);

    runtime.keyDown(press(), NOWHERE);
    vi.advanceTimersByTime(HOLD_MS);
    unbind();
    expect(calls).toEqual(["held", "let go", "held", "let go"]);
  });
});
