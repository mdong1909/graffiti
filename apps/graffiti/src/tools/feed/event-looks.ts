import type { RoutineWords } from "@graffiti/shared/lines/dayDigest.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { DigestEvent } from "@graffiti/ui/DayDigest";
import type { Icon } from "@phosphor-icons/react";
import {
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
  PaperPlaneTiltIcon,
  PlusCircleIcon,
  ProhibitIcon,
  SignatureIcon,
  ToolboxIcon,
  TrashIcon,
  UserIcon,
  UserSwitchIcon,
  XCircleIcon,
} from "@phosphor-icons/react";

import type { EventKind, ReportingTool } from "../events";

type EventLook = {
  icon: Icon;
  color: DigestEvent["color"];
  /** Where the thing stands once this has happened. */
  state?: NonNullable<DigestEvent["state"]>;
  /** Happens often and rarely matters by itself, so a day's fold into one line. */
  routine?: RoutineWords;
};

const EVENT_LOOKS: Record<EventKind, EventLook> = {
  "equipment.added": {
    icon: ToolboxIcon,
    color: "green",
    routine: { one: "piece of equipment added", many: "pieces of equipment added" },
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
    routine: { one: "file uploaded", many: "files uploaded" },
  },
  "files.replaced": {
    icon: FolderIcon,
    color: "orange",
    routine: { one: "new version uploaded", many: "new versions uploaded" },
  },
  "files.ended": {
    icon: FolderIcon,
    color: "orange",
    state: { label: "Ended", tone: "neutral" },
  },
  "files.trashed": {
    icon: TrashIcon,
    color: "gray",
    routine: { one: "file moved to the trash", many: "files moved to the trash" },
  },
  "files.restored": {
    icon: ClockCounterClockwiseIcon,
    color: "orange",
    routine: { one: "file restored", many: "files restored" },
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
    routine: { one: "issue given to someone", many: "issues given to someone" },
  },
  "issues.taken": {
    icon: UserIcon,
    color: "indigo",
    routine: { one: "issue taken", many: "issues taken" },
  },
  "issues.linked": {
    icon: LinkSimpleIcon,
    color: "indigo",
    routine: { one: "link added to an issue", many: "links added to issues" },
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
    routine: { one: "later invite", many: "later invites" },
  },
  "tenders.resent": {
    icon: GavelIcon,
    color: "teal",
    routine: { one: "invite resent", many: "invites resent" },
  },
  "tenders.bid": {
    icon: GavelIcon,
    color: "teal",
    routine: { one: "sealed bid", many: "sealed bids" },
  },
  "tenders.declined": {
    icon: GavelIcon,
    color: "gray",
    routine: { one: "vendor declined", many: "vendors declined" },
  },
};

const isEventKind = (kind: string): kind is EventKind => Object.hasOwn(EVENT_LOOKS, kind);

/** Null for a kind this page is too old to know, reported by a newer server. */
export const findEventLook = (kind: string): EventLook | null =>
  isEventKind(kind) ? EVENT_LOOKS[kind] : null;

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
