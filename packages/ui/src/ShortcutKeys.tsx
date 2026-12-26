import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import type { PressDisplay } from "@graffiti/shared/shortcuts/keys.ts";
import { Fragment } from "react";

import { KeyCaps } from "./KeyCaps.tsx";
import { useShortcutKeys } from "./shortcuts/react.tsx";

import classes from "./ShortcutKeys.module.css";

/**
 * A shortcut’s keys as caps, read through the person’s keymap: each way to press it joined by
 * “or”, a sequence’s two keys by an arrow. `first` draws only the first way, for a hint at the end
 * of a menu item or button. Draws nothing when the shortcut is turned off.
 */
export function ShortcutKeys({ shortcut, first = false }: { shortcut: Shortcut; first?: boolean }) {
  const presses = useShortcutKeys(shortcut);
  const shown = first ? presses.slice(0, 1) : presses;
  if (shown.length === 0) {
    return null;
  }
  return (
    <span className={classes.keys}>
      {shown.map((press, index) => (
        <Fragment key={index}>
          {index > 0 && <span className={classes.word}>or</span>}
          <Press press={press} />
        </Fragment>
      ))}
    </span>
  );
}

function Press({ press }: { press: PressDisplay }) {
  if (press.kind !== "sequence") {
    return press.steps.map((caps, index) => <KeyCaps key={index} keys={caps} />);
  }
  return press.steps.map((caps, index) => (
    <Fragment key={index}>
      {index > 0 && (
        <span className={classes.word} role="img" aria-label="then">
          →
        </span>
      )}
      <KeyCaps keys={caps} />
    </Fragment>
  ));
}
