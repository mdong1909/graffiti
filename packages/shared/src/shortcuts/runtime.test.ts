import { QuestionIcon } from "@phosphor-icons/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { defineShortcut, defineShortcutGroup } from "./define.ts";
import { createShortcutRuntime, HOLD_MS, SEQUENCE_MS } from "./runtime.ts";
import type { ShortcutKeyEvent } from "./runtime.ts";

const HELP = defineShortcut({
  id: "help",
  keys: "?",
  does: "Help",
  group: defineShortcutGroup({
    id: "anywhere",
    label: "Anywhere",
    icon: QuestionIcon,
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

describe("a sequence", () => {
  const GO_TO_ISSUES = defineShortcut({
    id: "go.issues",
    keys: "G I",
    does: "Go to Issues",
    group: HELP.group,
  });

  const pressG = (event: Partial<ShortcutKeyEvent> = {}) =>
    press({ key: "g", code: "KeyG", shiftKey: false, ...event });

  const pressI = () => press({ key: "i", code: "KeyI", shiftKey: false });

  const bindGoTo = () => {
    vi.useFakeTimers();

    const runtime = createShortcutRuntime();
    const waits: Array<string | null> = [];
    const runs: Array<string> = [];

    runtime.bind({ shortcut: GO_TO_ISSUES, run: () => void runs.push("issues"), since: 0 });
    runtime.subscribe(() => waits.push(runtime.waiting()?.key ?? null));

    return { runtime, waits, runs };
  };

  it("says which key it waits after, until the second key runs it", () => {
    const { runtime, waits, runs } = bindGoTo();

    runtime.keyDown(pressG(), NOWHERE);
    expect(waits).toEqual(["g"]);

    runtime.keyDown(pressI(), NOWHERE);
    expect(waits).toEqual(["g", null]);
    expect(runs).toEqual(["issues"]);
  });

  it("stops waiting after a while, on another key, or when the window loses focus", () => {
    const { runtime, waits, runs } = bindGoTo();

    runtime.keyDown(pressG(), NOWHERE);
    vi.advanceTimersByTime(SEQUENCE_MS);
    runtime.keyDown(pressI(), { ...NOWHERE, now: SEQUENCE_MS });
    runtime.keyDown(pressG(), NOWHERE);
    runtime.keyDown(press({ key: "x", code: "KeyX", shiftKey: false }), NOWHERE);
    runtime.keyDown(pressG(), NOWHERE);
    runtime.reset();

    expect(waits).toEqual(["g", null, "g", null, "g", null]);
    expect(runs).toEqual([]);
  });

  it("keeps waiting while the first key is held down", () => {
    const { runtime, waits, runs } = bindGoTo();

    runtime.keyDown(pressG(), NOWHERE);
    vi.advanceTimersByTime(SEQUENCE_MS - 1);
    runtime.keyDown(pressG({ repeat: true }), { ...NOWHERE, now: SEQUENCE_MS - 1 });
    vi.advanceTimersByTime(SEQUENCE_MS - 1);
    expect(waits).toEqual(["g"]);

    runtime.keyDown(pressI(), { ...NOWHERE, now: 2 * SEQUENCE_MS - 2 });
    expect(runs).toEqual(["issues"]);
  });

  it("never waits after a key typed in a text field", () => {
    const { runtime, waits } = bindGoTo();
    const field = {
      tagName: "INPUT",
      closest: (selector: string) => (selector.includes("data-shortcuts") ? null : field),
    } as unknown as Element;

    runtime.keyDown(pressG(), { ...NOWHERE, target: field });

    expect(waits).toEqual([]);
  });
});
