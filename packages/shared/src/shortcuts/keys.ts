/**
 * Keys as written in a shortcut (`"mod+K"`, `"?"`, `"G I"`, `"mod mod"`), parsed once into steps
 * that match key events, draw as key caps, and read as `aria-keyshortcuts`.
 */

/** One key pressed with the modifiers held for it. `key` is lowercase for letters. */
export interface KeyStep {
  key: string;
  mod: boolean;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
}

/**
 * One way to press a shortcut: a chord (one step), a sequence of two steps (G then I), or the
 * platform modifier tapped twice on its own (`"mod mod"`).
 */
export type KeyPress =
  | { kind: "chord"; step: KeyStep }
  | { kind: "sequence"; steps: readonly [KeyStep, KeyStep] }
  | { kind: "double-tap" };

/** Keys as a shortcut declares them: one way to press it, or several, any of which works. */
export type ShortcutKeySpec = string | ReadonlyArray<string>;

/** Names people write for keys, to the `KeyboardEvent.key` value they match. */
const KEY_NAMES: ReadonlyMap<string, string> = new Map([
  ["esc", "Escape"],
  ["escape", "Escape"],
  ["enter", "Enter"],
  ["return", "Enter"],
  ["space", " "],
  ["tab", "Tab"],
  ["backspace", "Backspace"],
  ["delete", "Delete"],
  ["up", "ArrowUp"],
  ["down", "ArrowDown"],
  ["left", "ArrowLeft"],
  ["right", "ArrowRight"],
  ["arrowup", "ArrowUp"],
  ["arrowdown", "ArrowDown"],
  ["arrowleft", "ArrowLeft"],
  ["arrowright", "ArrowRight"],
  ["↑", "ArrowUp"],
  ["↓", "ArrowDown"],
  ["←", "ArrowLeft"],
  ["→", "ArrowRight"],
  ["home", "Home"],
  ["end", "End"],
  ["pageup", "PageUp"],
  ["pagedown", "PageDown"],
  ["−", "-"],
]);

/** Parses one step: modifiers and a key joined by `+` (`"mod+shift+Z"`, `"mod++"`). */
function parseStep(text: string): KeyStep {
  // A trailing "+" is the key itself: "mod++" is mod and +, "+" alone is +.
  const parts =
    text === "+"
      ? ["+"]
      : text.endsWith("++")
        ? [...text.slice(0, -2).split("+"), "+"]
        : text.split("+");
  const step: KeyStep = { key: "", mod: false, ctrl: false, alt: false, shift: false };
  for (const [index, part] of parts.entries()) {
    const lower = part.toLowerCase();
    if (index === parts.length - 1) {
      step.key = normalizeKey(part);
    } else if (lower === "mod") {
      step.mod = true;
    } else if (lower === "ctrl" || lower === "control") {
      step.ctrl = true;
    } else if (lower === "alt" || lower === "option") {
      step.alt = true;
    } else if (lower === "shift") {
      step.shift = true;
    } else {
      throw new Error(`Unknown modifier “${part}” in shortcut keys “${text}”.`);
    }
  }
  if (step.key === "") {
    throw new Error(`Shortcut keys “${text}” name no key.`);
  }
  return step;
}

function normalizeKey(key: string): string {
  const named = KEY_NAMES.get(key.toLowerCase());
  if (named) {
    return named;
  }
  return key.length === 1 ? key.toLowerCase() : key;
}

/** Parses one way to press a shortcut. */
export function parseKeyPress(text: string): KeyPress {
  const trimmed = text.trim();
  if (/^mod\s+mod$/i.test(trimmed)) {
    return { kind: "double-tap" };
  }
  const steps = trimmed.split(/\s+/);
  const [first, second] = steps;
  if (first === undefined || steps.length > 2) {
    throw new Error(`Shortcut keys “${text}” must be one key or two in a row.`);
  }
  return second === undefined
    ? { kind: "chord", step: parseStep(first) }
    : { kind: "sequence", steps: [parseStep(first), parseStep(second)] };
}

/** Parses every way to press a shortcut. */
export function parseShortcutKeys(spec: ShortcutKeySpec): ReadonlyArray<KeyPress> {
  return (typeof spec === "string" ? [spec] : spec).map(parseKeyPress);
}

/** What a step needs from a keyboard event. */
export interface KeyEventLike {
  key: string;
  code?: string | undefined;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

/**
 * Whether an event presses this step. Modifiers must match exactly; `mod` is ⌘ on a Mac and Ctrl
 * elsewhere. Shift is ignored for a symbol (? is Shift and / on most layouts), and with Alt held
 * a letter matches by its physical key, since Alt changes the character on a Mac.
 */
export function stepMatches(step: KeyStep, event: KeyEventLike, mac: boolean): boolean {
  const meta = step.mod && mac;
  const ctrl = step.ctrl || (step.mod && !mac);
  if (event.metaKey !== meta || event.ctrlKey !== ctrl || event.altKey !== step.alt) {
    return false;
  }
  const letter = /^[a-z0-9]$/.test(step.key);
  if ((letter || step.key.length > 1) && event.shiftKey !== step.shift) {
    return false;
  }
  if (step.alt && letter && event.code) {
    return event.code === `Key${step.key.toUpperCase()}` || event.code === `Digit${step.key}`;
  }
  return normalizeKey(event.key) === step.key;
}

/** Whether two steps are the same keys. */
export function sameStep(a: KeyStep, b: KeyStep): boolean {
  return (
    a.key === b.key &&
    a.mod === b.mod &&
    a.ctrl === b.ctrl &&
    a.alt === b.alt &&
    a.shift === b.shift
  );
}

/** Whether two ways to press are the same keys. */
export function samePress(a: KeyPress, b: KeyPress): boolean {
  if (a.kind === "chord" && b.kind === "chord") {
    return sameStep(a.step, b.step);
  }
  if (a.kind === "sequence" && b.kind === "sequence") {
    return sameStep(a.steps[0], b.steps[0]) && sameStep(a.steps[1], b.steps[1]);
  }
  return a.kind === "double-tap" && b.kind === "double-tap";
}

/**
 * Whether a press is a character with no modifier (J, ?, /, G then I), the kind WCAG 2.1.4 lets
 * people turn off. Esc, Enter, Tab, and arrows aren't characters.
 */
export function isSingleCharacter(press: KeyPress): boolean {
  const step =
    press.kind === "chord" ? press.step : press.kind === "sequence" ? press.steps[0] : null;
  return (
    step !== null &&
    step.key.length === 1 &&
    step.key !== " " &&
    !step.mod &&
    !step.ctrl &&
    !step.alt
  );
}

const DISPLAY: ReadonlyMap<string, string> = new Map([
  ["Escape", "Esc"],
  ["ArrowUp", "↑"],
  ["ArrowDown", "↓"],
  ["ArrowLeft", "←"],
  ["ArrowRight", "→"],
  [" ", "Space"],
  ["-", "−"],
]);

/** A step as key caps, modifiers first: `["⌘", "Shift", "Z"]`, `["Ctrl", "K"]`. */
export function displayStep(step: KeyStep, mac: boolean): ReadonlyArray<string> {
  const caps: Array<string> = [];
  if (step.ctrl) {
    caps.push(mac ? "⌃" : "Ctrl");
  }
  if (step.mod) {
    caps.push(mac ? "⌘" : "Ctrl");
  }
  if (step.alt) {
    caps.push(mac ? "⌥" : "Alt");
  }
  if (step.shift) {
    caps.push("Shift");
  }
  caps.push(DISPLAY.get(step.key) ?? (step.key.length === 1 ? step.key.toUpperCase() : step.key));
  return caps;
}

/** How one way to press draws: its steps' caps, in order, and whether it's a tap-twice. */
export interface PressDisplay {
  steps: ReadonlyArray<ReadonlyArray<string>>;
  kind: KeyPress["kind"];
}

export function displayPress(press: KeyPress, mac: boolean): PressDisplay {
  if (press.kind === "double-tap") {
    const modifier = mac ? "⌘" : "Ctrl";
    return { kind: press.kind, steps: [[modifier], [modifier]] };
  }
  const steps = press.kind === "chord" ? [press.step] : press.steps;
  return { kind: press.kind, steps: steps.map((step) => displayStep(step, mac)) };
}

const ARIA: ReadonlyMap<string, string> = new Map([[" ", "Space"]]);

/**
 * The presses as `aria-keyshortcuts` (`"Meta+K /"`), or undefined when none can be written there:
 * sequences and taps have no form in it.
 */
export function ariaKeys(presses: ReadonlyArray<KeyPress>, mac: boolean): string | undefined {
  const written = presses.flatMap((press) => {
    if (press.kind !== "chord") {
      return [];
    }
    const { step } = press;
    const parts: Array<string> = [];
    if (step.ctrl || (step.mod && !mac)) {
      parts.push("Control");
    }
    if (step.mod && mac) {
      parts.push("Meta");
    }
    if (step.alt) {
      parts.push("Alt");
    }
    if (step.shift) {
      parts.push("Shift");
    }
    parts.push(ARIA.get(step.key) ?? (step.key.length === 1 ? step.key.toUpperCase() : step.key));
    return [parts.join("+")];
  });
  return written.length > 0 ? written.join(" ") : undefined;
}

/**
 * Keys the browser keeps for itself, so a page never sees them (or shouldn't take them): closing,
 * opening, and reopening tabs and windows, the address bar, and quitting.
 */
const RESERVED: ReadonlyArray<KeyPress> = [
  "mod+W",
  "mod+T",
  "mod+N",
  "mod+Q",
  "mod+L",
  "mod+R",
  "mod+Tab",
  "mod+shift+T",
  "mod+shift+N",
  "mod+shift+W",
  "ctrl+Tab",
  "ctrl+shift+Tab",
].map(parseKeyPress);

/** Whether the browser keeps this press for itself. */
export function isReserved(press: KeyPress): boolean {
  return RESERVED.some((reserved) => samePress(reserved, press));
}
