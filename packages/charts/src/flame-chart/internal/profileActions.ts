import type { Action } from "@graffiti/ui/actions";
import { FireIcon, GitDiffIcon, PackageIcon, PathIcon } from "@phosphor-icons/react";

import { colorByAction, copyAction } from "../../core/actions.ts";
import type { ChartColorByOption } from "../../core/actions.ts";
import type { Profile, ProfileColorBy } from "../profile.ts";

const COLOR_BY: ReadonlyArray<ChartColorByOption<ProfileColorBy>> = [
  { value: "heat", label: "Self time", icon: FireIcon },
  { value: "package", label: "Package", icon: PackageIcon },
  { value: "diff", label: "Change from previous run", icon: GitDiffIcon },
];

/** The Color by submenu, with the choices this profile has. */
export function profileColorByAction(
  current: ProfileColorBy,
  choices: ReadonlyArray<ProfileColorBy>,
  onChange: (colorBy: ProfileColorBy) => void,
): Action {
  return colorByAction(
    current,
    COLOR_BY.filter((option) => choices.includes(option.value)),
    onChange,
  );
}

/**
 * A frame's or a function's menu: zoom to it, the app's own ways to open it, show its span in a
 * linked trace, copy its name and file, and compare with the previous run. Items that don't apply
 * are left out.
 */
export function profileFunctionActions({
  fn,
  profile,
  zoom,
  open,
  span,
  showSpan,
  compare,
}: {
  fn: string;
  profile: Profile;
  zoom?: Action | undefined;
  /** The app's ways to open the function elsewhere: "Open in callers and callees". */
  open?: ReadonlyArray<Action> | undefined;
  span?: string | null | undefined;
  showSpan?: ((span: string) => void) | undefined;
  compare?: (() => void) | undefined;
}): Array<Action> {
  const actions: Array<Action> = [];
  if (zoom) {
    actions.push(zoom);
  }
  actions.push(...(open ?? []));
  if (span && showSpan) {
    actions.push({
      group: "open",
      label: "Show in trace",
      icon: PathIcon,
      onSelect: () => showSpan(span),
    });
  }
  actions.push(copyAction("function name", fn));
  const file = profile.functions?.[fn]?.file;
  if (file) {
    actions.push(copyAction("file and line", file));
  }
  if (compare) {
    actions.push({
      group: "other",
      label: "Compare with previous run",
      icon: GitDiffIcon,
      onSelect: compare,
    });
  }
  return actions;
}
