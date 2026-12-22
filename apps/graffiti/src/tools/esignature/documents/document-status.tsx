import type { DocumentStatus as DocumentStatusValue } from "@graffiti/shared/records/enums.ts";
import type { ExtendedDocumentStatus } from "@graffiti/shared/records/extended-document-status.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Badge } from "@graffiti/ui/primitives/badge";
import type { BadgeProps } from "@graffiti/ui/primitives/badge";
import type { MarkColor } from "@graffiti/ui/primitives/mark";
import {
  CheckCircleIcon,
  ClockIcon,
  FileIcon,
  HourglassSimpleLowIcon,
  SignatureIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { HTMLAttributes } from "react";

import classes from "./document-status.module.css";

type FriendlyStatus = {
  label: string;
  labelExtended: string;
  icon?: Icon;
};

export const FRIENDLY_STATUS_MAP: Record<ExtendedDocumentStatus, FriendlyStatus> = {
  PENDING: {
    label: "Pending",
    labelExtended: "Document pending",
    icon: ClockIcon,
  },
  COMPLETED: {
    label: "Completed",
    labelExtended: "Document completed",
    icon: CheckCircleIcon,
  },
  DRAFT: {
    label: "Draft",
    labelExtended: "Document draft",
    icon: FileIcon,
  },
  REJECTED: {
    label: "Rejected",
    labelExtended: "Document rejected",
    icon: XCircleIcon,
  },
  CANCELLED: {
    label: "Cancelled",
    labelExtended: "Document cancelled",
    icon: XCircleIcon,
  },
  EXPIRED: {
    label: "Expired",
    labelExtended: "Document expired",
    icon: HourglassSimpleLowIcon,
  },
  INBOX: {
    label: "Inbox",
    labelExtended: "Document inbox",
    icon: SignatureIcon,
  },
  ALL: {
    label: "All",
    labelExtended: "Document All",
  },
};

export type DocumentStatusProps = HTMLAttributes<HTMLSpanElement> & {
  status: ExtendedDocumentStatus;
  inheritColor?: boolean;
};

export const DocumentStatus = ({
  className,
  status,
  inheritColor,
  ...props
}: DocumentStatusProps) => {
  const { label, icon: Icon } = FRIENDLY_STATUS_MAP[status];

  return (
    <span className={cn(classes.root, className)} {...props}>
      {Icon && (
        <Icon size={16} className={classes.icon} data-status={inheritColor ? undefined : status} />
      )}
      {label}
    </span>
  );
};

/** A document's status as a badge, in its status's tone. */
export const DocumentStatusBadge = ({ status }: { status: DocumentStatusValue }) => (
  <Badge variant={STATUS_BADGE_VARIANTS[status]}>{FRIENDLY_STATUS_MAP[status].label}</Badge>
);

/** The tint of a document's mark, by its status. */
export const DOCUMENT_STATUS_MARK_COLORS: Record<DocumentStatusValue, MarkColor> = {
  DRAFT: "gray",
  PENDING: "blue",
  COMPLETED: "positive",
  REJECTED: "red",
  CANCELLED: "gray",
};

const STATUS_BADGE_VARIANTS: Record<DocumentStatusValue, BadgeProps["variant"]> = {
  DRAFT: "neutral",
  PENDING: "secondary",
  COMPLETED: "default",
  REJECTED: "destructive",
  CANCELLED: "neutral",
};
