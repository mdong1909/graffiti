import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { useShortcut } from "../shortcuts/index.ts";
import type { Shortcut } from "../shortcuts/index.ts";

/**
 * A mode a page works in, in place: customizing a homepage or a sidebar, editing a profile. Every
 * mode starts, saves, and ends the same way, and Esc (`exit`) means Done in each, so leaving one
 * never loses work by surprise. A layout saves as it changes and has no Cancel; a draft saves on
 * Done (`save`) and keeps Cancel (`discard`).
 */
export interface EditMode {
  active: boolean;
  /** Starts it, keeping `anchor` (what was clicked) where it is on screen as the page reflows. */
  start: (anchor?: Element | null) => void;
  /** Done, and Esc: saves a draft first, and stays in the mode if that fails. */
  done: () => void;
  /** A draft's Cancel, which drops it. Undefined for a mode with nothing to drop. */
  cancel: (() => void) | undefined;
  /** True while a draft is saving. */
  saving: boolean;
}

export interface EditModeOptions {
  /** The mode's Esc, declared with the app's shortcuts so Help lists it. */
  exit: Shortcut;
  /** Saves a draft on Done. Rejects to stay in the mode. Without it, changes save as they happen. */
  save?: (() => Promise<void>) | undefined;
  /** Drops a draft on Cancel. */
  discard?: (() => void) | undefined;
  /** False while something inside the mode takes Esc itself, like a name being typed. */
  escapes?: boolean | undefined;
  /**
   * Whether it's on, for a mode another part of the app also starts (a profile opened from its
   * link). Without it, the mode keeps its own state.
   */
  controlled?: { active: boolean; set: (active: boolean) => void } | undefined;
}

export function useEditMode({
  exit,
  save,
  discard,
  escapes = true,
  controlled,
}: EditModeOptions): EditMode {
  const [own, setOwn] = useState(false);
  const active = controlled ? controlled.active : own;
  const setActive = controlled ? controlled.set : setOwn;
  const [saving, setSaving] = useState(false);
  const keepInPlace = useKeepInPlace();

  const start = useCallback(
    (anchor?: Element | null) => {
      keepInPlace(anchor ?? null);
      setActive(true);
    },
    [keepInPlace, setActive],
  );

  const done = useCallback(() => {
    if (!save) {
      setActive(false);
      return;
    }
    setSaving(true);
    save().then(
      () => {
        setSaving(false);
        setActive(false);
      },
      () => {
        // The draft stays open; whatever saves it shows why it couldn't.
        setSaving(false);
      },
    );
  }, [save, setActive]);

  const cancel = useCallback(() => {
    discard?.();
    setActive(false);
  }, [discard, setActive]);

  useShortcut(exit, done, { when: active && escapes && !saving, inText: true });

  return { active, start, done, cancel: discard ? cancel : undefined, saving };
}

/** The element's scroll container: the nearest ancestor that scrolls, or the page. */
function scrollerOf(element: Element): Element {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) {
      return node;
    }
  }
  return document.scrollingElement ?? document.documentElement;
}

/** The element, or for one that takes no room (`display: contents`) its first child that does. */
function boxOf(element: Element): Element | null {
  let node: Element | null = element;
  while (node && getComputedStyle(node).display === "contents") {
    node = node.firstElementChild;
  }
  return node;
}

/**
 * Call with an element before a change that reflows the page; after it renders, the page is
 * scrolled so the element is where it was on screen, as if the rest had moved around it.
 */
export function useKeepInPlace(): (element: Element | null) => void {
  const kept = useRef<{ element: Element; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!kept.current) {
      return;
    }
    const { element, top } = kept.current;
    kept.current = null;
    const shift = element.getBoundingClientRect().top - top;
    if (element.isConnected && shift !== 0) {
      scrollerOf(element).scrollTop += shift;
    }
  });
  return useCallback((element: Element | null) => {
    const box = element ? boxOf(element) : null;
    kept.current = box ? { element: box, top: box.getBoundingClientRect().top } : null;
  }, []);
}
