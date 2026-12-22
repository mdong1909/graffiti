import { ExtendedDocumentStatus } from "@graffiti/shared/records/extended-document-status.ts";
import { EmptyNote } from "@graffiti/ui/primitives/empty-note";
import type { MarkColor } from "@graffiti/ui/primitives/mark";
import {
  CheckCircleIcon,
  FileTextIcon,
  HourglassSimpleLowIcon,
  PencilSimpleIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { match } from "ts-pattern";

export type DocumentsTableEmptyStateProps = { status: ExtendedDocumentStatus };

export const DocumentsTableEmptyState = ({ status }: DocumentsTableEmptyStateProps) => {
  const { message, icon, color } = match(status)
    .returnType<{ message: string; icon: Icon; color?: MarkColor }>()
    .with(ExtendedDocumentStatus.COMPLETED, () => ({
      message:
        "There are no completed documents yet. Documents that you have created or received will appear here once completed.",
      icon: CheckCircleIcon,
    }))
    .with(ExtendedDocumentStatus.DRAFT, () => ({
      message:
        "There are no active drafts at the current moment. You can upload a document to start drafting.",
      icon: PencilSimpleIcon,
    }))
    .with(ExtendedDocumentStatus.CANCELLED, () => ({
      message:
        "There are no cancelled documents. Documents you cancel will remain here as a record that they were distributed.",
      icon: XCircleIcon,
    }))
    .with(ExtendedDocumentStatus.REJECTED, () => ({
      message:
        "There are no rejected documents. Documents that a recipient declines to sign will appear here.",
      icon: XCircleIcon,
    }))
    .with(ExtendedDocumentStatus.EXPIRED, () => ({
      message:
        "There are no documents with expired signing links. You can redistribute a document to renew its expiration.",
      icon: HourglassSimpleLowIcon,
    }))
    .with(ExtendedDocumentStatus.ALL, () => ({
      message:
        "You have not yet created or received any documents. To create a document please upload one.",
      icon: FileTextIcon,
    }))
    .otherwise(() => ({
      message:
        "All documents have been processed. Any new documents that are sent or received will show here.",
      icon: CheckCircleIcon,
      color: "positive",
    }));

  return (
    <EmptyNote icon={icon} color={color} bordered data-testid="empty-document-state">
      {message}
    </EmptyNote>
  );
};
