import type { MarkColor } from "@graffiti/ui/Mark";
import type { Icon } from "@phosphor-icons/react";
import {
  ArrowsInSimpleIcon,
  ChatCenteredTextIcon,
  CheckCircleIcon,
  CircleHalfIcon,
  CircleIcon,
  ClockCounterClockwiseIcon,
  EyeSlashIcon,
  FoldersIcon,
  FolderIcon,
  GavelIcon,
  MapTrifoldIcon,
  MoonIcon,
  PaperPlaneTiltIcon,
  PaperclipIcon,
  PlusCircleIcon,
  ProhibitIcon,
  ShareNetworkIcon,
  SignatureIcon,
  StorefrontIcon,
  TagIcon,
  ToolboxIcon,
  TrashIcon,
  UserIcon,
  UserSwitchIcon,
  XCircleIcon,
} from "@phosphor-icons/react";

import type { EventKind } from "../events";

type EventLook = {
  icon: Icon;
  color: MarkColor;
};

const closedIssue: EventLook = {
  icon: CheckCircleIcon,
  color: "positive",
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
  },
  "equipment.returned": {
    icon: ToolboxIcon,
    color: "green",
  },
  "esignature.sent": {
    icon: PaperPlaneTiltIcon,
    color: "violet",
  },
  "esignature.signed": {
    icon: SignatureIcon,
    color: "violet",
  },
  "esignature.refused": {
    icon: XCircleIcon,
    color: "red",
  },
  "esignature.completed": {
    icon: CheckCircleIcon,
    color: "positive",
  },
  "esignature.cancelled": {
    icon: ProhibitIcon,
    color: "gray",
  },
  "esignature.signerReplaced": {
    icon: UserSwitchIcon,
    color: "violet",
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
  },
  "issues.commented": {
    icon: ChatCenteredTextIcon,
    color: "indigo",
  },
  "issues.started": {
    icon: CircleHalfIcon,
    color: "indigo",
  },
  "issues.paused": {
    icon: CircleIcon,
    color: "gray",
  },
  "issues.finished": closedIssue,
  "issues.reopened": {
    icon: ClockCounterClockwiseIcon,
    color: "indigo",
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
    icon: PaperclipIcon,
    color: "indigo",
  },
  "issues.shared": {
    icon: ShareNetworkIcon,
    color: "indigo",
  },
  "issues.unshared": {
    icon: EyeSlashIcon,
    color: "gray",
  },
  "issues.projectChanged": {
    icon: FoldersIcon,
    color: "gray",
  },
  "issues.signed": closedIssue,
  "issues.signingRefused": closedIssue,
  "issues.signingCancelled": closedIssue,
  "issues.biddingEnded": closedIssue,
  "issues.quiet": {
    icon: MoonIcon,
    color: "yellow",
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
  "vendors.added": {
    icon: StorefrontIcon,
    color: "grape",
  },
  "vendors.merged": {
    icon: StorefrontIcon,
    color: "grape",
  },
  "vendors.archived": {
    icon: StorefrontIcon,
    color: "gray",
  },
  "vendors.returned": {
    icon: StorefrontIcon,
    color: "grape",
  },
};

const isEventKind = (kind: string): kind is EventKind => Object.hasOwn(EVENT_LOOKS, kind);

/** Null for a kind this page is too old to know, reported by a newer server. */
export const findEventLook = (kind: string): EventLook | null =>
  isEventKind(kind) ? EVENT_LOOKS[kind] : null;
