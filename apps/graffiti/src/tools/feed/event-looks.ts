import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { MarkColor } from "@graffiti/ui/Mark";
import type { PostThing } from "@graffiti/ui/posts/PostCard";
import type { Icon } from "@phosphor-icons/react";
import {
  ArrowsInSimpleIcon,
  ChatCenteredTextIcon,
  CheckCircleIcon,
  CircleHalfIcon,
  CircleIcon,
  ClockCounterClockwiseIcon,
  FolderIcon,
  GavelIcon,
  LinkSimpleIcon,
  MoonIcon,
  MapTrifoldIcon,
  PulseIcon,
  PaperPlaneTiltIcon,
  PlusCircleIcon,
  ProhibitIcon,
  SignatureIcon,
  TagIcon,
  ToolboxIcon,
  TrashIcon,
  UserIcon,
  UserSwitchIcon,
  XCircleIcon,
} from "@phosphor-icons/react";

import type { EventKind, ReportingTool } from "../events";

type EventLook = {
  icon: Icon;
  color: MarkColor;
  /** Where the thing stands once this has happened. */
  state?: NonNullable<PostThing["state"]>;
};

const EVENT_LOOKS: Record<EventKind, EventLook> = {
  "equipment.added": {
    icon: ToolboxIcon,
    color: "green",
  },
  "equipment.itemsAdded": {
    icon: ToolboxIcon,
    color: "green",
  },
  "equipment.replaced": {
    icon: ToolboxIcon,
    color: "green",
  },
  "equipment.retired": {
    icon: ToolboxIcon,
    color: "gray",
    state: { label: "Retired", tone: "neutral" },
  },
  "equipment.returned": {
    icon: ToolboxIcon,
    color: "green",
    state: { label: "In use", tone: "positive" },
  },
  "esignature.sent": {
    icon: PaperPlaneTiltIcon,
    color: "violet",
    state: { label: "Out for signing", tone: "info" },
  },
  "esignature.signed": {
    icon: SignatureIcon,
    color: "violet",
    state: { label: "Out for signing", tone: "info" },
  },
  "esignature.refused": {
    icon: XCircleIcon,
    color: "red",
    state: { label: "Refused", tone: "danger" },
  },
  "esignature.completed": {
    icon: CheckCircleIcon,
    color: "positive",
    state: { label: "Completed", tone: "positive" },
  },
  "esignature.cancelled": {
    icon: ProhibitIcon,
    color: "gray",
    state: { label: "Cancelled", tone: "neutral" },
  },
  "esignature.signerReplaced": {
    icon: UserSwitchIcon,
    color: "violet",
    state: { label: "Out for signing", tone: "info" },
  },
  "files.uploaded": {
    icon: FolderIcon,
    color: "orange",
  },
  "files.replaced": {
    icon: FolderIcon,
    color: "orange",
  },
  "files.compressed": {
    icon: ArrowsInSimpleIcon,
    color: "gray",
  },
  "files.categorized": {
    icon: TagIcon,
    color: "blue",
  },
  "files.categorizingFailed": {
    icon: TagIcon,
    color: "red",
  },
  "files.ended": {
    icon: FolderIcon,
    color: "orange",
    state: { label: "Ended", tone: "neutral" },
  },
  "files.trashed": {
    icon: TrashIcon,
    color: "gray",
  },
  "files.restored": {
    icon: ClockCounterClockwiseIcon,
    color: "orange",
  },
  "issues.opened": {
    icon: PlusCircleIcon,
    color: "indigo",
    state: { label: "To do", tone: "neutral" },
  },
  "issues.commented": {
    icon: ChatCenteredTextIcon,
    color: "indigo",
  },
  "issues.started": {
    icon: CircleHalfIcon,
    color: "indigo",
    state: { label: "In progress", tone: "info" },
  },
  "issues.paused": {
    icon: CircleIcon,
    color: "gray",
    state: { label: "To do", tone: "neutral" },
  },
  "issues.finished": {
    icon: CheckCircleIcon,
    color: "positive",
    state: { label: "Done", tone: "positive" },
  },
  "issues.reopened": {
    icon: ClockCounterClockwiseIcon,
    color: "indigo",
    state: { label: "Reopened", tone: "info" },
  },
  "issues.assigned": {
    icon: UserIcon,
    color: "indigo",
  },
  "issues.taken": {
    icon: UserIcon,
    color: "indigo",
  },
  "issues.linked": {
    icon: LinkSimpleIcon,
    color: "indigo",
  },
  "issues.signed": {
    icon: CheckCircleIcon,
    color: "positive",
    state: { label: "Done", tone: "positive" },
  },
  "issues.quiet": {
    icon: MoonIcon,
    color: "yellow",
    state: { label: "Gone quiet", tone: "warning" },
  },
  "map.imported": {
    icon: MapTrifoldIcon,
    color: "green",
  },
  "map.replaced": {
    icon: MapTrifoldIcon,
    color: "green",
  },
  "tenders.opened": {
    icon: GavelIcon,
    color: "teal",
    state: { label: "Accepting", tone: "info" },
  },
  "tenders.invited": {
    icon: GavelIcon,
    color: "teal",
  },
  "tenders.resent": {
    icon: GavelIcon,
    color: "teal",
  },
  "tenders.bid": {
    icon: GavelIcon,
    color: "teal",
  },
  "tenders.declined": {
    icon: GavelIcon,
    color: "gray",
  },
};

const isEventKind = (kind: string): kind is EventKind => Object.hasOwn(EVENT_LOOKS, kind);

/** Null for a kind this page is too old to know, reported by a newer server. */
export const findEventLook = (kind: string): EventLook | null =>
  isEventKind(kind) ? EVENT_LOOKS[kind] : null;

/** A kind's icon and color, also for one this page is too old to know. */
export const toEventLook = (kind: string): Pick<EventLook, "icon" | "color"> => {
  const { icon = PulseIcon, color = "gray" } = findEventLook(kind) ?? {};

  return { icon, color };
};

const TOOL_LOOKS: Record<ReportingTool, { label: string; color: ToolColor }> = {
  files: { label: "Files", color: "orange" },
  esignature: { label: "Signing", color: "violet" },
  issues: { label: "Issues", color: "indigo" },
  tenders: { label: "Tenders", color: "teal" },
  equipment: { label: "Equipment", color: "green" },
  // Not the map's own green, which is equipment's too.
  map: { label: "Map", color: "yellow" },
};

/** The tools events come from, as a chart draws them. */
export const EVENT_SOURCES = Object.entries(TOOL_LOOKS).map(([id, look]) => ({ id, ...look }));
