import type { Icon } from "@phosphor-icons/react";
import {
  CheckCircleIcon,
  DownloadSimpleIcon,
  EyeIcon,
  HourglassSimpleLowIcon,
  PencilSimpleIcon,
  PenNibIcon,
} from "@phosphor-icons/react";

import type { MainAction } from "./documents";

type MainActionInfo = {
  label: string;
  icon: Icon;
  /** The document is waiting on you. */
  isYourTurn?: boolean;
  isDisabled?: boolean;
};

export const MAIN_ACTIONS: Record<MainAction, MainActionInfo> = {
  sign: { label: "Sign", icon: PenNibIcon, isYourTurn: true },
  approve: { label: "Approve", icon: CheckCircleIcon, isYourTurn: true },
  edit: { label: "Edit", icon: PencilSimpleIcon },
  view: { label: "View", icon: EyeIcon, isDisabled: true },
  download: { label: "Download", icon: DownloadSimpleIcon },
  expired: { label: "Expired", icon: HourglassSimpleLowIcon, isDisabled: true },
};
