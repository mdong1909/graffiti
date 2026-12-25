import type { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { Badge } from "@graffiti/ui/Badge";
import type { BadgeTone } from "@graffiti/ui/Badge";

const STATUS_LABELS: Record<DocumentStatus, string> = {
  PENDING: "Pending",
  COMPLETED: "Completed",
  DRAFT: "Draft",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

type DocumentStatusBadgeProps = {
  status: DocumentStatus;
  size?: "xs" | "sm";
};

/** A document's status as a badge, in its status's tone. */
export const DocumentStatusBadge = ({ status, size }: DocumentStatusBadgeProps) => (
  <Badge tone={STATUS_BADGE_TONES[status]} size={size}>
    {STATUS_LABELS[status]}
  </Badge>
);

const STATUS_BADGE_TONES: Record<DocumentStatus, BadgeTone> = {
  DRAFT: "neutral",
  PENDING: "info",
  COMPLETED: "positive",
  REJECTED: "danger",
  CANCELLED: "neutral",
};
