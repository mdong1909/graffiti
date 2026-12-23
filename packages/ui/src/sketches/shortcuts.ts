import { ArrowLeftIcon, ArrowRightIcon, EyeSlashIcon } from "@phosphor-icons/react";

import { SHARED_CONCEPTS } from "../concepts.ts";
import { defineShortcut, defineShortcutGroup } from "../shortcuts/index.ts";
import type { Shortcut } from "../shortcuts/index.ts";

export const ON_A_SKETCH = defineShortcutGroup({
  id: "sketch",
  label: "On a sketch",
  icon: SHARED_CONCEPTS.sketch.icon,
  color: SHARED_CONCEPTS.sketch.color,
  where: "place",
});

/** Hides the sketch's bar for a clean screenshot, and brings it back. */
export const TOGGLE_SKETCH_CONTROLS = defineShortcut({
  id: "sketch.controls",
  keys: ".",
  does: "Show or hide the sketch’s bar",
  label: "Hide the bar",
  icon: EyeSlashIcon,
  group: ON_A_SKETCH,
});

/** The collection's page before this one, the overview first. */
export const PREVIOUS_SKETCH_PAGE = defineShortcut({
  id: "sketch.previous",
  keys: "←",
  does: "Go to the collection’s previous page",
  label: "Previous page",
  icon: ArrowLeftIcon,
  group: ON_A_SKETCH,
});

/** The collection's page after this one. */
export const NEXT_SKETCH_PAGE = defineShortcut({
  id: "sketch.next",
  keys: "→",
  does: "Go to the collection’s next page",
  label: "Next page",
  icon: ArrowRightIcon,
  group: ON_A_SKETCH,
});

/** The sketch page's shortcuts, for the app's own list of shortcuts. */
export const SKETCH_SHORTCUTS: ReadonlyArray<Shortcut> = [
  TOGGLE_SKETCH_CONTROLS,
  PREVIOUS_SKETCH_PAGE,
  NEXT_SKETCH_PAGE,
];
