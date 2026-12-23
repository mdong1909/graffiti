import { useHydrated } from "@graffiti/client/useHydrated.ts";
import { graphemes } from "@graffiti/shared/format/format.js";
import { Kbd } from "@mantine/core";

import classes from "./KeyCaps.module.css";

/** A key with a name (Enter, Esc, Ctrl) or several characters (`1.`), not one symbol: drawn wider. */
function isWide(key: string): boolean {
  return graphemes(key).length > 1;
}

function platformModifier(): string {
  return /Mac|iP(hone|ad)/.test(navigator.platform) ? "⌘" : "Ctrl";
}

/**
 * The modifier for shortcuts on this computer: ⌘ on a Mac, Ctrl elsewhere. The server renders ⌘,
 * and the browser swaps it after hydrating, so the page hydrates unchanged.
 */
export function useModifierKey(): string {
  return useHydrated() ? platformModifier() : "⌘";
}

/**
 * Keys pressed together, each on its own cap: `<KeyCaps keys={["mod", "K"]} />`. `mod` is ⌘ on a Mac
 * and Ctrl elsewhere. A single symbol or letter is a square cap, so ⌘ and K match; a named key
 * (Enter, Esc, Shift) or anything longer than one character is as wide as it needs. The caps are Mantine's `Kbd`, styled by the theme,
 * and size themselves to the text around them, so the same component works in a sentence, a
 * menu, a tooltip, and a search box. `size="lg"` draws them half again as large, for the keys to
 * learn first.
 */
export function KeyCaps({
  keys,
  label,
  size,
}: {
  keys: ReadonlyArray<string>;
  label?: string | undefined;
  size?: "lg" | undefined;
}) {
  const modifier = useModifierKey();
  const shown = keys.map((key) => (key === "mod" ? modifier : key));
  return (
    <kbd className={classes.keys} data-size={size} aria-label={label ?? shown.join(" ")}>
      {shown.map((key, index) => (
        <Kbd key={index} data-wide={isWide(key) ? "" : undefined} aria-hidden>
          {key}
        </Kbd>
      ))}
    </kbd>
  );
}
