import type { Action } from "@graffiti/ui/actions";
import {
  ArrowCounterClockwiseIcon,
  CopyIcon,
  MagnifyingGlassPlusIcon,
  PaletteIcon,
  RulerIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

/** One way a chart can color its marks, for its Color by submenu. */
export interface ChartColorByOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly icon: Icon;
}

/** The Color by submenu: what the marks' colors mean, with a check on the current one. */
export function colorByAction<T extends string>(
  current: T,
  options: ReadonlyArray<ChartColorByOption<T>>,
  onChange: (value: T) => void,
): Action {
  return {
    group: "other",
    label: "Color by",
    icon: PaletteIcon,
    choices: options.map((option) => ({
      label: option.label,
      icon: option.icon,
      current: option.value === current,
      onSelect: () => onChange(option.value),
    })),
  };
}

/** Switches between a log and a linear scale. `what` names it when it isn't an axis ("color scale"). */
export function scaleAction(
  current: "log" | "linear",
  onChange: (scale: "log" | "linear") => void,
  what = "scale",
): Action {
  const next = current === "log" ? "linear" : "log";
  return {
    group: "other",
    label: `Use a ${next} ${what}`,
    icon: RulerIcon,
    onSelect: () => onChange(next),
  };
}

/** Zoom to a mark or a range, for a mark's menu. */
export function zoomToAction(onSelect: () => void, label = "Zoom to this"): Action {
  return { group: "primary", label, icon: MagnifyingGlassPlusIcon, onSelect };
}

/** Show all, in a chart's menu once it's zoomed. */
export function resetZoomAction(onSelect: () => void): Action {
  return { group: "other", label: "Show all", icon: ArrowCounterClockwiseIcon, onSelect };
}

/** Copies a value; `what` names it ("span ID"). */
export function copyAction(what: string, value: string): Action {
  return { group: "copy", label: `Copy ${what}`, icon: CopyIcon, copy: value };
}
