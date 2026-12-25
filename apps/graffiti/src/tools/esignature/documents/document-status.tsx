import type { DocumentStatus as DocumentStatusValue } from "@graffiti/shared/records/enums.ts";
import { Badge } from "@graffiti/ui/Badge";
import type { BadgeTone } from "@graffiti/ui/Badge";
import type { MarkColor } from "@graffiti/ui/Mark";
import { CheckCircleIcon, ClockIcon, FileIcon, XCircleIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import type { HTMLAttributes } from "react";

import classes from "./document-status.module.css";

type FriendlyStatus = {
  label: string;
  icon: Icon;
};

const FRIENDLY_STATUS_MAP: Record<DocumentStatusValue, FriendlyStatus> = {
  PENDING: {
    label: "Pending",
    icon: ClockIcon,
  },
  COMPLETED: {
    label: "Completed",
    icon: CheckCircleIcon,
  },
  DRAFT: {
    label: "Draft",
    icon: FileIcon,
  },
  REJECTED: {
    label: "Rejected",
    icon: XCircleIcon,
  },
  CANCELLED: {
    label: "Cancelled",
    icon: XCircleIcon,
  },
};

export type DocumentStatusProps = HTMLAttributes<HTMLSpanElement> & {
  status: DocumentStatusValue;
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
    <span className={clsx(classes.root, className)} {...props}>
      <Icon size={16} className={classes.icon} data-status={inheritColor ? undefined : status} />
      {label}
    </span>
  );
};

type DocumentStatusBadgeProps = {
  status: DocumentStatusValue;
  size?: "xs" | "sm";
};

/** A document's status as a badge, in its status's tone. */
export const DocumentStatusBadge = ({ status, size }: DocumentStatusBadgeProps) => (
  <Badge tone={STATUS_BADGE_TONES[status]} size={size}>
    {FRIENDLY_STATUS_MAP[status].label}
  </Badge>
);

/** The tint of a document's mark, by its status. */
export const DOCUMENT_STATUS_MARK_COLORS: Record<DocumentStatusValue, MarkColor> = {
  DRAFT: "gray",
  PENDING: "blue",
  COMPLETED: "positive",
  REJECTED: "red",
  CANCELLED: "gray",
};

const STATUS_BADGE_TONES: Record<DocumentStatusValue, BadgeTone> = {
  DRAFT: "neutral",
  PENDING: "info",
  COMPLETED: "positive",
  REJECTED: "danger",
  CANCELLED: "neutral",
};
