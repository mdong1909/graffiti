import type { CiCheckState } from "@graffiti/shared/git/checks.ts";
import { tintText } from "@graffiti/shared/theme/color.ts";
import type { PositiveColor, ToolColor } from "@graffiti/shared/theme/color.ts";
import { Tooltip } from "@mantine/core";
import {
  CheckIcon,
  CircleDashedIcon,
  HandIcon,
  ProhibitIcon,
  SkipForwardIcon,
  SpinnerGapIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import { Mark } from "../../Mark.tsx";
import type { MarkSize } from "../../Mark.tsx";

/** Each state's icon and color, and a plain word an app replaces with its own copy through `label`. */
export const CI_CHECK_STATE_LOOKS: Readonly<
  Record<CiCheckState, { icon: Icon; color: ToolColor | "gray" | PositiveColor; label: string }>
> = {
  passed: { icon: CheckIcon, color: "positive", label: "Passed" },
  failed: { icon: XIcon, color: "red", label: "Failed" },
  manual: { icon: HandIcon, color: "orange", label: "Waiting on someone" },
  running: { icon: SpinnerGapIcon, color: "blue", label: "Running" },
  queued: { icon: CircleDashedIcon, color: "yellow", label: "Queued" },
  canceled: { icon: ProhibitIcon, color: "gray", label: "Canceled" },
  skipped: { icon: SkipForwardIcon, color: "gray", label: "Skipped" },
};

/**
 * A check's state: a `Mark` in its color to lead a check's row, or with `variant="icon"` the bare
 * icon in that color, for a line of text or the end of someone else's row. `label` names the
 * check for the tooltip and screen readers (“Windows x86-64 tests failed”); without it, the
 * state's word is read.
 */
export function CiCheckMark({
  state,
  variant = "mark",
  size = "sm",
  label,
}: {
  state: CiCheckState;
  variant?: "mark" | "icon" | undefined;
  /** The mark's size; an icon is 14px at `xs` and 16px otherwise. */
  size?: MarkSize | undefined;
  label?: string | undefined;
}) {
  const look = CI_CHECK_STATE_LOOKS[state];
  const words = label ?? look.label;
  if (variant === "mark") {
    return <Mark color={look.color} icon={look.icon} size={size} label={words} />;
  }
  return (
    <Tooltip label={words} openDelay={200}>
      <look.icon
        size={size === "xs" ? 14 : 16}
        weight="bold"
        color={tintText(look.color)}
        role="img"
        aria-label={words}
        style={{ flex: "none" }}
      />
    </Tooltip>
  );
}
