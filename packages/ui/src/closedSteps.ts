/**
 * Whether steps are drawn while they're closed. By default they are, so the browser's find sees
 * them. A page with hundreds, such as a thread's transcript, draws what a step or a group of them
 * holds only once it opens, and all of it while its own find bar is open.
 */

import { createContext, useContext, useState } from "react";
import type { SyntheticEvent } from "react";

/** Set false around steps to draw only what's open. */
export const DrawClosedSteps = createContext(true);

interface ClosedStep {
  drawn: boolean;
  onToggle: (event: SyntheticEvent<HTMLDetailsElement>) => void;
  onOpen: () => void;
}

/**
 * What a `details` of steps spreads on itself, and on its `summary`, and whether to draw its body.
 * `onOpened` hears as it opens and closes, with a click before the browser draws it open.
 */
export function useClosedStep(open: boolean, onOpened?: (opened: boolean) => void): ClosedStep {
  const all = useContext(DrawClosedSteps);
  const [opened, setOpened] = useState(open);
  return {
    drawn: all || open || opened,
    onToggle: (event) => {
      if (event.target === event.currentTarget) {
        setOpened(event.currentTarget.open);
        onOpened?.(event.currentTarget.open);
      }
    },
    // A click draws the body before the browser opens to it, so it never opens empty.
    onOpen: () => setOpened(true),
  };
}
