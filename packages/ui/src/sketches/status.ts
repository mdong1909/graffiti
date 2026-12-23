import type { SketchStatus } from "@graffiti/shared/sketches/sketch.ts";
import {
  HammerIcon,
  NotePencilIcon,
  PaperPlaneTiltIcon,
  PauseCircleIcon,
  ProhibitIcon,
  SealCheckIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import type { BadgeTone } from "../Badge.tsx";

/** How each status reads, on the index's headings and badges and a sketch's bar: its word, icon, and tone. */
export const SKETCH_STATUS_LOOKS: Record<
  SketchStatus,
  { label: string; icon: Icon; tone: BadgeTone }
> = {
  draft: { label: "Draft", icon: NotePencilIcon, tone: "neutral" },
  proposed: { label: "Proposed", icon: PaperPlaneTiltIcon, tone: "info" },
  approved: { label: "Approved", icon: SealCheckIcon, tone: "positive" },
  building: { label: "Building", icon: HammerIcon, tone: "accent" },
  deferred: { label: "Deferred", icon: PauseCircleIcon, tone: "warning" },
  declined: { label: "Declined", icon: ProhibitIcon, tone: "danger" },
};
