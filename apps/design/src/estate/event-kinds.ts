import type { BadgeTone } from "@graffiti/ui/Badge";
import type { MarkColor } from "@graffiti/ui/Mark";
import type { Icon } from "@phosphor-icons/react";
import {
  CheckCircleIcon,
  ClockIcon,
  FolderIcon,
  GavelIcon,
  PaperPlaneTiltIcon,
  PencilSimpleIcon,
  SignatureIcon,
  SignOutIcon,
  TrophyIcon,
  XCircleIcon,
} from "@phosphor-icons/react";

type EventKindInfo = {
  /** The tool that reports it, by slug. */
  tool: string;
  icon: Icon;
  color: MarkColor;
  /** How it reads. `{actor}`, `{thing}` and `{detail}` are filled in from the event. */
  sentence: string;
  /** The same under the thing's own name, which it leaves out so a phone has room for the rest. */
  brief: string;
  /** Where the thing stands once this has happened. */
  state: { label: string; tone: BadgeTone };
  /**
   * Happens all day and rarely matters by itself. How several read together: "3 clock-ins". Only
   * kinds with this are rolled up.
   */
  routine?: { one: string; many: string };
};

/** What tools report, as the architecture plan names them: the tool, then what happened. */
const EVENT_KINDS = {
  "esignature.sent": {
    tool: "esignature",
    icon: PaperPlaneTiltIcon,
    color: "violet",
    sentence: "{actor} sent {thing} to {detail}",
    brief: "{actor} sent it to {detail}",
    state: { label: "Out for signing", tone: "info" },
  },
  "esignature.signed": {
    tool: "esignature",
    icon: SignatureIcon,
    color: "violet",
    sentence: "{actor} signed {thing}",
    brief: "{actor} signed",
    state: { label: "Out for signing", tone: "info" },
  },
  "esignature.refused": {
    tool: "esignature",
    icon: XCircleIcon,
    color: "red",
    sentence: "{actor} refused to sign {thing}: “{detail}”",
    brief: "{actor} refused: “{detail}”",
    state: { label: "Refused", tone: "danger" },
  },
  "esignature.completed": {
    tool: "esignature",
    icon: CheckCircleIcon,
    color: "positive",
    sentence: "Everyone has signed {thing}",
    brief: "Everyone has signed",
    state: { label: "Completed", tone: "positive" },
  },
  "tenders.opened": {
    tool: "tenders",
    icon: GavelIcon,
    color: "teal",
    sentence: "{actor} opened a tender for {thing}, closing {detail}",
    brief: "{actor} opened it, closing {detail}",
    state: { label: "Taking bids", tone: "info" },
  },
  // Bids are sealed until the tender closes, so this can't say who from.
  "tenders.bid": {
    tool: "tenders",
    icon: GavelIcon,
    color: "teal",
    sentence: "A sealed bid came in for {thing}",
    brief: "A sealed bid came in",
    state: { label: "Taking bids", tone: "info" },
    routine: { one: "sealed bid", many: "sealed bids" },
  },
  "tenders.awarded": {
    tool: "tenders",
    icon: TrophyIcon,
    color: "positive",
    sentence: "The council awarded {thing} to {detail}",
    brief: "The council chose {detail}",
    state: { label: "Awarded", tone: "positive" },
  },
  "documents.filed": {
    tool: "documents",
    icon: FolderIcon,
    color: "orange",
    sentence: "{thing} was filed in {detail}",
    brief: "Filed in {detail}",
    state: { label: "Filed", tone: "neutral" },
    routine: { one: "document filed", many: "documents filed" },
  },
  "attendance.in": {
    tool: "attendance",
    icon: ClockIcon,
    color: "cyan",
    sentence: "{actor} clocked in",
    brief: "{actor} clocked in",
    state: { label: "On site", tone: "neutral" },
    routine: { one: "clock-in", many: "clock-ins" },
  },
  "attendance.out": {
    tool: "attendance",
    icon: SignOutIcon,
    color: "cyan",
    sentence: "{actor} clocked out",
    brief: "{actor} clocked out",
    state: { label: "Day over", tone: "neutral" },
    routine: { one: "clock-out", many: "clock-outs" },
  },
  "attendance.corrected": {
    tool: "attendance",
    icon: PencilSimpleIcon,
    color: "yellow",
    sentence: "{actor} corrected {detail}",
    brief: "{actor} corrected {detail}",
    state: { label: "Corrected", tone: "warning" },
  },
} satisfies Record<string, EventKindInfo>;

export type EventKind = keyof typeof EVENT_KINDS;

export const getEventKind = (kind: EventKind): EventKindInfo => EVENT_KINDS[kind];
