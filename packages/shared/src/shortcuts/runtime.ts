import type { Shortcut } from "./define.ts";
import { isSingleCharacter, parseShortcutKeys, samePress, sameStep, stepMatches } from "./keys.ts";
import type { KeyEventLike, KeyPress, KeyStep, ShortcutKeySpec } from "./keys.ts";

/**
 * The one place shortcuts are decided: which are bound now, which keys each answers after a
 * person’s overrides, and what a key press runs. Framework-free; `ShortcutListener` feeds it the
 * page’s key events and `useShortcut` binds to it.
 */

/** How long a consequential shortcut waits after it’s bound before it answers. */
export const SETTLE_MS = 500;

/**
 * How long the first key of a sequence waits for the second. Controls show their second key
 * meanwhile, so it leaves time to read them.
 */
export const SEQUENCE_MS = 3000;

/** How long a key with a `hold` is down before it counts as held rather than tapped. */
export const HOLD_MS = 300;

/** Longest a modifier press may last to count as a tap, and the most time between two taps. */
const TAP_MS = 300;
const BETWEEN_TAPS_MS = 400;

/**
 * A person’s own keys: overrides by shortcut id (`null` turns one off), and whether
 * single-character shortcuts (J, ?, G then I) answer at all.
 */
export interface ShortcutKeymap {
  overrides: Readonly<Record<string, ShortcutKeySpec | null>>;
  singleKey: boolean;
}

export const DEFAULT_KEYMAP: ShortcutKeymap = { overrides: {}, singleKey: true };

/** Where bindings come from: `useShortcut` while mounted and its `when` holds. */
export interface ShortcutBinding {
  shortcut: Shortcut;
  /** Runs it. Returning `false` says it didn’t apply, so the key goes on to the next binding. */
  run: () => boolean | void;
  /** The element it answers inside, or null when that element isn’t on the page. */
  scope?: (() => Element | null) | undefined;
  /**
   * The overlay it belongs to (a tour, a first-run flow): it answers wherever the key lands, but
   * only while that overlay, or a dialog of its own inside it, is the topmost one.
   */
  layer?: (() => Element | null) | undefined;
  /** Also answers while a dialog or menu owns the keyboard. */
  inLayers?: boolean | undefined;
  /** Answers in text fields and editors too, like ⌘K and ⌘Enter. */
  inText?: boolean | undefined;
  /** A held key repeats it, for J, K, and arrows. */
  repeat?: boolean | undefined;
  /**
   * Makes a tap and a hold two things: `run` waits until the key is let go, and one kept down
   * calls this with `true`, then `false` once it's let go, without running.
   */
  hold?: ((held: boolean) => void) | undefined;
  /** When it was bound, for a consequential shortcut’s settle. */
  since: number;
}

/** What the page looked like when a key landed, read before any handler could change it. */
export interface PressContext {
  /** The element the key was pressed on; null or `<body>` for the page itself. */
  target: Element | null;
  /** The topmost open dialog, menu, popover, or palette, which owns the keys while it’s open. */
  layer: Element | null;
  now: number;
}

/** What a key event needs to carry, so tests can pass plain objects. */
export interface ShortcutKeyEvent extends KeyEventLike {
  repeat: boolean;
  isComposing: boolean;
  defaultPrevented: boolean;
  preventDefault: () => void;
}

/** The key a binding is asked about, and whether it types a character where text goes. */
interface PressedKey {
  key: string;
  /** The physical key, which is the same when Shift is let go before it. */
  code: string | undefined;
  character: boolean;
}

/** Text fields and editors, which keep their keys unless a shortcut opts in. */
const TEXT_FIELD = [
  'input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="reset"], [type="range"], [type="color"], [type="file"])',
  "textarea",
  "select",
  '[contenteditable]:not([contenteditable="false"])',
  '[role="textbox"]',
  '[role="combobox"]',
].join(", ");

/** Controls Enter and Space activate on their own. */
const ACTIVATES =
  'button, a[href], summary, select, input, [role="button"], [role="link"], [role="menuitem"], [role="option"], [role="tab"], [role="checkbox"], [role="switch"]';

/** Anything focusable that isn’t the page: a consequential shortcut never answers from one. */
const OWN_KEYS = `${TEXT_FIELD}, ${ACTIVATES}, iframe, [tabindex]:not([tabindex="-1"])`;

export interface ShortcutRuntime {
  bind: (binding: ShortcutBinding) => () => void;
  setKeymap: (keymap: ShortcutKeymap) => void;
  setMac: (mac: boolean) => void;
  /** The keys a shortcut answers now, after overrides; empty when it’s off. */
  presses: (shortcut: Shortcut) => ReadonlyArray<KeyPress>;
  /** Whether anything has it bound right now. */
  isBound: (shortcut: Shortcut) => boolean;
  subscribe: (listener: () => void) => () => void;
  /** Changes whenever a binding, the keymap, or the platform does. */
  version: () => number;
  /** The first key of a sequence, while the second is waited for. Subscribers hear it change. */
  waiting: () => KeyStep | null;
  keyDown: (event: ShortcutKeyEvent, context: PressContext) => void;
  keyUp: (event: { key: string; code?: string | undefined }, context: PressContext) => void;
  /** The window lost focus: drop half a sequence, a tap, or a held key. */
  reset: () => void;
}

export function createShortcutRuntime({
  mac = true,
  warn = () => undefined,
}: { mac?: boolean; warn?: (message: string) => void } = {}): ShortcutRuntime {
  const bindings: Array<ShortcutBinding> = [];
  const listeners = new Set<() => void>();
  let keymap = DEFAULT_KEYMAP;
  let isMac = mac;
  let version = 0;
  let resolved = new Map<string, ReadonlyArray<KeyPress>>();
  let pending: { step: KeyStep; at: number; timer: ReturnType<typeof setTimeout> } | null = null;
  let tapDownAt: number | null = null;
  let lastTap: number | null = null;
  let down: {
    binding: ShortcutBinding;
    press: PressedKey;
    timer: ReturnType<typeof setTimeout>;
    held: boolean;
  } | null = null;

  const pressDown = (binding: ShortcutBinding, press: PressedKey) => {
    letGo();
    const pressed = {
      binding,
      press,
      held: false,
      timer: setTimeout(() => {
        pressed.held = true;
        binding.hold?.(true);
      }, HOLD_MS),
    };
    down = pressed;
  };

  /** Ends the key that's down, and says whether it had been held. */
  const letGo = (): boolean => {
    if (!down) {
      return false;
    }
    const { binding, timer, held } = down;
    down = null;
    clearTimeout(timer);
    if (held) {
      binding.hold?.(false);
    }
    return held;
  };

  const isDown = ({ key, code }: { key: string; code?: string | undefined }) =>
    down !== null && (down.press.code ? down.press.code === code : down.press.key === key);

  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const changed = () => {
    version += 1;
    resolved = new Map();
    notify();
  };

  /** Waits for a sequence's second key after `step`, or stops waiting. */
  const waitAfter = (step: KeyStep | null, now = 0) => {
    const before = pending?.step ?? null;
    clearTimeout(pending?.timer);
    pending = step && { step, at: now, timer: setTimeout(() => waitAfter(null), SEQUENCE_MS) };
    if (step !== before) {
      notify();
    }
  };

  const presses = (shortcut: Shortcut): ReadonlyArray<KeyPress> => {
    const known = resolved.get(shortcut.id);
    if (known) {
      return known;
    }
    const override = keymap.overrides[shortcut.id];
    let list = shortcut.defaults;
    if (override === null) {
      list = [];
    } else if (override !== undefined) {
      try {
        list = parseShortcutKeys(override);
      } catch {
        // An override that no longer reads falls back to the default.
      }
    }
    if (!keymap.singleKey) {
      list = list.filter((press) => !isSingleCharacter(press));
    }
    resolved.set(shortcut.id, list);
    return list;
  };

  const eligible = (
    binding: ShortcutBinding,
    context: PressContext,
    repeat: boolean,
    press: PressedKey,
  ) => {
    const { shortcut } = binding;
    if (repeat && !binding.repeat) {
      return false;
    }
    if (shortcut.consequential && context.now - binding.since < SETTLE_MS) {
      return false;
    }
    const scope = binding.scope ? binding.scope() : null;
    if (binding.scope && !scope) {
      return false;
    }
    if (binding.layer) {
      const own = binding.layer();
      if (!own || !context.layer || !own.contains(context.layer)) {
        return false;
      }
    } else if (!binding.inLayers && context.layer && !(scope && context.layer.contains(scope))) {
      return false;
    }
    const target = context.target;
    const onPage = !target || target.tagName === "BODY" || target.tagName === "HTML";
    if (target && target.closest('[data-shortcuts="off"]')) {
      return false;
    }
    if (shortcut.consequential) {
      if (onPage) {
        return true;
      }
      if (!scope || !target || !scope.contains(target)) {
        return false;
      }
      const own = target.closest(OWN_KEYS);
      return !own || own === scope || !scope.contains(own);
    }
    if (scope && (!target || !scope.contains(target))) {
      return false;
    }
    if ((press.key === "Enter" || press.key === " ") && target && target.closest(ACTIVATES)) {
      return false;
    }
    if (!target || target.closest(TEXT_FIELD) === null) {
      return true;
    }
    // In a field, a character is typing, even for a shortcut that answers in text (/ in ⌘K or /).
    return Boolean(binding.inText) && !press.character;
  };

  /** Runs the first binding that takes the key: the innermost scope first, then the newest. */
  const runFirst = (
    candidates: ReadonlyArray<ShortcutBinding>,
    context: PressContext,
    repeat: boolean,
    press: PressedKey,
  ): boolean => {
    const ordered = [...candidates].reverse().sort((a, b) => depth(b, context) - depth(a, context));
    for (const binding of ordered) {
      if (!eligible(binding, context, repeat, press)) {
        continue;
      }
      if (binding.hold && press.code !== undefined) {
        pressDown(binding, press);
        return true;
      }
      if (binding.run() !== false) {
        return true;
      }
    }
    return false;
  };

  const runtime: ShortcutRuntime = {
    bind(binding) {
      const clash = bindings.find(
        (other) =>
          other.shortcut.id !== binding.shortcut.id &&
          !other.scope &&
          !binding.scope &&
          // A layer's binding answers only while its overlay is on top, and a page's never does.
          !other.layer &&
          !binding.layer &&
          presses(other.shortcut).some((press) =>
            presses(binding.shortcut).some((mine) => samePress(press, mine)),
          ),
      );
      if (clash && import.meta.env.DEV) {
        warn(
          `Shortcuts ${clash.shortcut.id} and ${binding.shortcut.id} answer the same keys on this page; ${clash.shortcut.id} never runs.`,
        );
      }
      bindings.push(binding);
      changed();
      return () => {
        const index = bindings.indexOf(binding);
        if (index !== -1) {
          bindings.splice(index, 1);
          if (down?.binding === binding) {
            letGo();
          }
          changed();
        }
      };
    },
    setKeymap(next) {
      keymap = next;
      changed();
    },
    setMac(next) {
      if (next !== isMac) {
        isMac = next;
        changed();
      }
    },
    presses,
    isBound: (shortcut) => bindings.some((binding) => binding.shortcut.id === shortcut.id),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    version: () => version,
    waiting: () => pending?.step ?? null,
    keyDown(event, context) {
      const modifier = isMac ? "Meta" : "Control";
      if (event.key === modifier && !event.repeat) {
        tapDownAt = context.now;
      } else if (event.key !== modifier) {
        tapDownAt = null;
        lastTap = null;
      }
      if (event.isComposing || event.key === "Process" || event.defaultPrevented) {
        return;
      }
      const repeat = event.repeat;
      if (repeat && isDown(event)) {
        event.preventDefault();
        return;
      }
      if (repeat && pending && stepMatches(pending.step, event, isMac)) {
        waitAfter(pending.step, context.now);
        event.preventDefault();
        return;
      }
      const pressed: PressedKey = {
        key: event.key,
        code: event.code,
        character: event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey,
      };
      if (pending && context.now - pending.at <= SEQUENCE_MS) {
        const first = pending.step;
        waitAfter(null);
        const seconds = bindings.filter((binding) =>
          presses(binding.shortcut).some(
            (press) =>
              press.kind === "sequence" &&
              sameStep(press.steps[0], first) &&
              stepMatches(press.steps[1], event, isMac),
          ),
        );
        if (runFirst(seconds, context, repeat, pressed)) {
          event.preventDefault();
          return;
        }
      }
      waitAfter(null);
      const chords = bindings.filter((binding) =>
        presses(binding.shortcut).some(
          (press) => press.kind === "chord" && stepMatches(press.step, event, isMac),
        ),
      );
      if (runFirst(chords, context, repeat, pressed)) {
        event.preventDefault();
        return;
      }
      for (const binding of bindings) {
        const start = presses(binding.shortcut).find(
          (press) => press.kind === "sequence" && stepMatches(press.steps[0], event, isMac),
        );
        if (start?.kind === "sequence" && !repeat && eligible(binding, context, false, pressed)) {
          waitAfter(start.steps[0], context.now);
          event.preventDefault();
          return;
        }
      }
    },
    keyUp(event, context) {
      if (down && isDown(event)) {
        const { binding } = down;
        if (!letGo()) {
          binding.run();
        }
        return;
      }
      const modifier = isMac ? "Meta" : "Control";
      if (event.key !== modifier || tapDownAt === null) {
        return;
      }
      const tapped = context.now - tapDownAt <= TAP_MS;
      tapDownAt = null;
      if (!tapped) {
        lastTap = null;
        return;
      }
      if (lastTap === null || context.now - lastTap > BETWEEN_TAPS_MS) {
        lastTap = context.now;
        return;
      }
      lastTap = null;
      const taps = bindings.filter((binding) =>
        presses(binding.shortcut).some((press) => press.kind === "double-tap"),
      );
      runFirst(taps, context, false, { key: event.key, code: event.code, character: false });
    },
    reset() {
      waitAfter(null);
      tapDownAt = null;
      lastTap = null;
      letGo();
    },
  };
  return runtime;
}

/** How deep a binding’s scope sits around the target: deeper scopes answer first. */
function depth(binding: ShortcutBinding, context: PressContext): number {
  const scope = binding.scope?.();
  if (!scope || !context.target || !scope.contains(context.target)) {
    return 0;
  }
  let count = 1;
  for (let node = scope.parentElement; node; node = node.parentElement) {
    count += 1;
  }
  return count;
}
