import type { BadgeTone } from "@graffiti/ui/Badge";

import type { SketchDocument, SketchStatus } from "./documents";
import { VIEWER } from "./documents";

type StatusFilter = {
  value: string;
  label: string;
  has: (document: SketchDocument) => boolean;
};

const has =
  (status: SketchStatus) =>
  (document: SketchDocument): boolean =>
    document.status === status;

const getViewer = ({ recipients }: SketchDocument) =>
  recipients.find(({ name }) => name === VIEWER);

/** The document waits on whoever is looking, whether or not their link still works. */
const isWaitingOnViewer = (document: SketchDocument) =>
  document.status === "PENDING" && getViewer(document)?.signingStatus === "NOT_SIGNED";

/** The app's filters: its five statuses, and two that pick out some of the pending ones. */
export const STATUS_FILTERS: ReadonlyArray<StatusFilter> = [
  { value: "INBOX", label: "Inbox", has: isWaitingOnViewer },
  { value: "DRAFT", label: "Draft", has: has("DRAFT") },
  { value: "PENDING", label: "Pending", has: has("PENDING") },
  {
    value: "EXPIRED",
    label: "Expired",
    has: ({ expired }) => expired !== null,
  },
  {
    value: "COMPLETED",
    label: "Completed",
    has: has("COMPLETED"),
  },
  { value: "REJECTED", label: "Rejected", has: has("REJECTED") },
  { value: "CANCELLED", label: "Cancelled", has: has("CANCELLED") },
];

type StatusBadge = { label: string; tone: BadgeTone };

const STATUS_BADGES: Record<SketchStatus, StatusBadge> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  PENDING: { label: "Pending", tone: "info" },
  COMPLETED: { label: "Completed", tone: "positive" },
  REJECTED: { label: "Rejected", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export const getStatusBadge = ({ status }: SketchDocument) => STATUS_BADGES[status];
