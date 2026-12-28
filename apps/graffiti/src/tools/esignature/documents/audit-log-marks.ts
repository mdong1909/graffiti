import type { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type { MarkColor } from "@graffiti/ui/Mark";
import {
  DotOutlineIcon,
  EnvelopeSimpleIcon,
  EyeIcon,
  FilePlusIcon,
  PaperPlaneTiltIcon,
  ProhibitIcon,
  SealCheckIcon,
  SignatureIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

type AuditLogType = keyof typeof DOCUMENT_AUDIT_LOG_TYPE;

type AuditLogMark = {
  icon: Icon;
  color: MarkColor;
};

/** The steps of a request worth finding by eye. The rest are a gray dot. */
export const getAuditLogMark = (type: AuditLogType): AuditLogMark =>
  AUDIT_LOG_MARKS[type] ?? { icon: DotOutlineIcon, color: "gray" };

const AUDIT_LOG_MARKS: Partial<Record<AuditLogType, AuditLogMark>> = {
  DOCUMENT_CREATED: { icon: FilePlusIcon, color: "gray" },
  DOCUMENT_SENT: { icon: PaperPlaneTiltIcon, color: "blue" },
  EMAIL_SENT: { icon: EnvelopeSimpleIcon, color: "blue" },
  DOCUMENT_OPENED: { icon: EyeIcon, color: "gray" },
  DOCUMENT_VIEWED: { icon: EyeIcon, color: "gray" },
  DOCUMENT_FIELD_INSERTED: { icon: SignatureIcon, color: "teal" },
  DOCUMENT_RECIPIENT_COMPLETED: { icon: SignatureIcon, color: "teal" },
  DOCUMENT_COMPLETED: { icon: SealCheckIcon, color: "positive" },
  DOCUMENT_RECIPIENT_REJECTED: { icon: ProhibitIcon, color: "red" },
  DOCUMENT_CANCELLED: { icon: ProhibitIcon, color: "red" },
  DOCUMENT_RECIPIENT_EXPIRED: { icon: ProhibitIcon, color: "red" },
};
