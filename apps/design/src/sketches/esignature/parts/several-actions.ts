import type { Icon } from "@phosphor-icons/react";
import { ClockCounterClockwiseIcon, CopyIcon, DownloadSimpleIcon } from "@phosphor-icons/react";

import type { SketchDocument } from "./documents";
import { MAIN_ACTIONS } from "./main-actions";

type RowAction = {
  label: string;
  icon: Icon;
  isYourTurn?: boolean;
  isDisabled?: boolean;
  /** Useful on any document, rather than what this one is waiting for. */
  isExtra?: boolean;
};

/** The main action first, then Duplicate and Download on every row, so those two line up down the column. */
export const getSeveralActions = ({ mainAction }: SketchDocument): ReadonlyArray<RowAction> => {
  if (mainAction === "download") {
    return EXTRAS;
  }

  return [mainAction ? MAIN_ACTIONS[mainAction] : RESEND, ...EXTRAS];
};

const RESEND: RowAction = { label: "Resend", icon: ClockCounterClockwiseIcon };

const EXTRAS: ReadonlyArray<RowAction> = [
  { label: "Duplicate", icon: CopyIcon, isExtra: true },
  { label: "Download", icon: DownloadSimpleIcon, isExtra: true },
];
