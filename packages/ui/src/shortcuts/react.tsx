import { keepInMemory } from "@graffiti/shared/cache/memory.ts";
import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import { ariaKeys, displayPress, sameStep } from "@graffiti/shared/shortcuts/keys.ts";
import type { PressDisplay } from "@graffiti/shared/shortcuts/keys.ts";
import { DEFAULT_KEYMAP, createShortcutRuntime } from "@graffiti/shared/shortcuts/runtime.ts";
import type { PressContext, ShortcutKeymap } from "@graffiti/shared/shortcuts/runtime.ts";
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import type { RefObject } from "react";

/** The page’s one runtime: one listener, every binding, and the person’s keymap. */
const runtime = createShortcutRuntime({
  // oxlint-disable-next-line no-console -- a development warning for two shortcuts on one key
  warn: (message) => console.warn(message),
});

/**
 * Open things that own the keys while they show: dialogs and modals, menus, popovers (Mantine
 * draws them as dialogs), and anything marked `data-shortcut-layer`. Hover cards are dialogs too
 * but open on a pointer resting on something, so they don’t take the keys.
 */
const LAYERS = '[aria-modal="true"], [role="dialog"], [role="menu"], [data-shortcut-layer]';
const NOT_LAYERS = '.mantine-HoverCard-dropdown, [data-shortcut-layer="none"]';

function topLayer(): Element | null {
  const open = [...document.querySelectorAll(LAYERS)].filter(
    (element) => !element.matches(NOT_LAYERS) && element.getClientRects().length > 0,
  );
  return open.at(-1) ?? null;
}

function contextFor(event: Event): PressContext {
  return {
    target: isElement(event.target) ? event.target : null,
    layer: topLayer(),
    now: performance.now(),
  };
}

/** Whether a key has been pressed on this page, for devices that report no fine pointer. */
let keyboardSeen = false;
keepInMemory(() => {
  keyboardSeen = false;
});
const keyboardListeners = new Set<() => void>();

/**
 * Feeds the page’s keys to the shortcuts, once, from `AppProvider`. It reads where each key landed
 * and which overlay is open in the capture phase, before any handler can close a dialog or move
 * focus, then decides once the key has bubbled up, so a field or control that handled the key
 * (`preventDefault`) keeps it.
 */
export function ShortcutListener({ keymap }: { keymap?: ShortcutKeymap | undefined }) {
  useEffect(() => {
    if (keymap) {
      runtime.setKeymap(keymap);
    }
  }, [keymap]);
  useEffect(() => {
    runtime.setMac(/Mac|iP(hone|ad)/.test(navigator.platform));
    let landed: PressContext | null = null;
    const capture = (event: KeyboardEvent) => {
      landed = contextFor(event);
      // A phone's on-screen keyboard sends keys too, but only into a field.
      if (!keyboardSeen && !isTextField(event.target)) {
        keyboardSeen = true;
        for (const listener of keyboardListeners) {
          listener();
        }
      }
    };
    const bubble = (event: KeyboardEvent) => {
      const context = landed ?? contextFor(event);
      landed = null;
      runtime.keyDown(event, context);
    };
    const up = (event: KeyboardEvent) => runtime.keyUp(event, contextFor(event));
    const reset = () => runtime.reset();
    window.addEventListener("keydown", capture, true);
    window.addEventListener("keydown", bubble);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", capture, true);
      window.removeEventListener("keydown", bubble);
      window.removeEventListener("keyup", up, true);
      window.removeEventListener("blur", reset);
    };
  }, []);
  return null;
}

/**
 * Applies the person’s keymap (their overrides, and whether single-letter shortcuts answer) while
 * mounted. Call it once, where the app has read the viewer’s settings; the defaults apply until it
 * runs and after it unmounts.
 */
export function useShortcutKeymap(keymap: ShortcutKeymap): void {
  useEffect(() => {
    runtime.setKeymap(keymap);
    return () => runtime.setKeymap(DEFAULT_KEYMAP);
  }, [keymap]);
}

/** How a binding behaves. */
export interface UseShortcutOptions {
  /** Bound only while true. Its hints show only then. */
  when?: boolean | undefined;
  /** Answers only from inside this element (a consequential shortcut also from the page itself). */
  scope?: RefObject<Element | null> | undefined;
  /**
   * The overlay this belongs to, marked `data-shortcut-layer`: it answers wherever the key lands,
   * but only while that overlay is the topmost one. For a tour or a flow over the page.
   */
  layer?: RefObject<Element | null> | undefined;
  /** Also answers while a dialog or menu owns the keyboard. */
  inLayers?: boolean | undefined;
  /** Answers in text fields and editors too, like ⌘K and ⌘Enter. */
  inText?: boolean | undefined;
  /** A held key repeats it, for J, K, and arrows. Off by default. */
  repeat?: boolean | undefined;
  /**
   * What keeping the key down does, called with `true` and then `false` once it's let go. `run`
   * then answers a tap, as the key is let go. A function that stays the same between renders.
   */
  hold?: ((held: boolean) => void) | undefined;
}

/**
 * Binds a shortcut while the component is mounted and `when` holds. `run` may return `false` to
 * say it didn’t apply this time, so the key goes on to the next binding or the page.
 */
export function useShortcut(
  shortcut: Shortcut,
  run: () => boolean | void,
  {
    when = true,
    scope,
    layer,
    inLayers = false,
    inText = false,
    repeat = false,
    hold,
  }: UseShortcutOptions = {},
): void {
  const latest = useRef(run);
  useLayoutEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    if (!when) {
      return;
    }
    return runtime.bind({
      shortcut,
      run: () => latest.current(),
      scope: scope ? () => scope.current : undefined,
      layer: layer ? () => layer.current : undefined,
      inLayers,
      inText,
      repeat,
      hold,
      since: performance.now(),
    });
  }, [shortcut, when, scope, layer, inLayers, inText, repeat, hold]);
}

/** Whether every control's keys show at once, while the key that asks for it is held. */
let revealed = false;
const revealListeners = new Set<() => void>();

/** Shows the keys of every control on the page (`ShortcutTooltip`), or hides them again. */
export function revealShortcuts(shown: boolean): void {
  revealed = shown;
  for (const listener of revealListeners) {
    listener();
  }
}
keepInMemory(() => revealShortcuts(false));

function subscribeRevealed(listener: () => void): () => void {
  revealListeners.add(listener);
  return () => revealListeners.delete(listener);
}

/** Whether every control's keys show now. False on the server. */
export function useShortcutsRevealed(): boolean {
  return useSyncExternalStore(
    subscribeRevealed,
    () => revealed,
    () => false,
  );
}

function useRuntimeVersion(): number {
  return useSyncExternalStore(runtime.subscribe, runtime.version, () => -1);
}

/**
 * The keys a shortcut answers now, after the person’s keymap, as caps: one entry per way to press
 * it. The server and the first render draw the defaults with Mac keys, so the page hydrates
 * unchanged; Ctrl replaces ⌘ elsewhere right after.
 */
export function useShortcutKeys(shortcut: Shortcut): ReadonlyArray<PressDisplay> {
  // Read as the snapshot: React Compiler would keep the keys from before a keymap change if they were
  // read from the runtime during render.
  const presses = useSyncExternalStore(
    runtime.subscribe,
    () => runtime.presses(shortcut),
    () => shortcut.defaults,
  );
  const mac = useSyncExternalStore(runtime.subscribe, isMacPlatform, () => true);
  return presses.map((press) => displayPress(press, mac));
}

/**
 * The key left to press, as caps, while the first key of the shortcut's sequence has been pressed
 * (I after G), so its control can show it. Null otherwise, and without a keyboard.
 */
export function useNextKey(shortcut: Shortcut | null): ReadonlyArray<string> | null {
  const waiting = useSyncExternalStore(runtime.subscribe, runtime.waiting, () => null);
  const isKeyboardShown = useHasKeyboard();
  if (!waiting || !shortcut || !isKeyboardShown || !runtime.isBound(shortcut)) {
    return null;
  }
  const press = runtime
    .presses(shortcut)
    .find((each) => each.kind === "sequence" && sameStep(each.steps[0], waiting));
  return (press && displayPress(press, isMacPlatform()).steps[1]) ?? null;
}

/** Whether something on the page has the shortcut bound right now. False on the server. */
export function useShortcutBound(shortcut: Shortcut): boolean {
  return useSyncExternalStore(
    runtime.subscribe,
    () => runtime.isBound(shortcut),
    () => false,
  );
}

/**
 * Whether each shortcut is bound right now, for a list that checks many at once. False for every
 * shortcut on the server.
 */
export function useShortcutBoundCheck(): (shortcut: Shortcut) => boolean {
  const version = useRuntimeVersion();
  return (shortcut) => version !== -1 && runtime.isBound(shortcut);
}

/** What `useShortcutProps` adds to a control. */
export interface ShortcutProps {
  "aria-keyshortcuts"?: string;
}

/**
 * Props for the control a shortcut presses: `aria-keyshortcuts` while it’s bound, so assistive
 * tech announces the key only when it works. Spread onto the button or menu item.
 */
export function useShortcutProps(shortcut: Shortcut | null): ShortcutProps {
  const version = useRuntimeVersion();
  if (version === -1 || !shortcut || !runtime.isBound(shortcut)) {
    return {};
  }
  const aria = ariaKeys(runtime.presses(shortcut), isMacPlatform());
  return aria ? { "aria-keyshortcuts": aria } : {};
}

function subscribeKeyboard(listener: () => void): () => void {
  keyboardListeners.add(listener);
  const queries = [FINE_POINTER, PHONE_WIDTH].map((query) => window.matchMedia(query));
  for (const query of queries) {
    query.addEventListener("change", listener);
  }
  return () => {
    keyboardListeners.delete(listener);
    for (const query of queries) {
      query.removeEventListener("change", listener);
    }
  };
}

function hasKeyboard(): boolean {
  return (
    !window.matchMedia(PHONE_WIDTH).matches &&
    (keyboardSeen || window.matchMedia(FINE_POINTER).matches)
  );
}

const FINE_POINTER = "(any-pointer: fine)";

/** The width the app's phone layout starts at. */
const PHONE_WIDTH = "(max-width: 640px)";

function isTextField(target: EventTarget | null): boolean {
  return isElement(target) && target.closest("input, textarea, select, [contenteditable]") !== null;
}

/**
 * Whether to show keys: the screen is wider than a phone's, and the device likely has a keyboard,
 * as it has a fine pointer or a key was pressed outside a text field. False on the server.
 */
export function useHasKeyboard(): boolean {
  return useSyncExternalStore(subscribeKeyboard, hasKeyboard, () => false);
}

function isElement(target: EventTarget | null): target is Element {
  return target !== null && "closest" in target;
}

function isMacPlatform(): boolean {
  return /Mac|iP(hone|ad)/.test(navigator.platform);
}
