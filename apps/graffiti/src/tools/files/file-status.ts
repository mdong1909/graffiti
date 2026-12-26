import type { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { dayNumber } from "@graffiti/shared/time/time.ts";

const FILE_STATUSES = {
  ongoing: { label: "Ongoing", tone: "positive" },
  ended: { label: "Ended", tone: "neutral" },
} as const;

/** What a file shows while its request for signatures isn't signed, named as signing's own pages name it. */
const REQUEST_STATUSES = {
  DRAFT: { label: "Draft", tone: "neutral" },
  PENDING: { label: "Pending", tone: "info" },
  REJECTED: { label: "Rejected", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
} as const;

/** Other words people have for a status, which search finds it by. */
const OTHER_STATUS_WORDS: Partial<Record<DocumentStatus, string>> = {
  PENDING: "waiting",
  REJECTED: "refused",
};

export type FileStatus = keyof typeof FILE_STATUSES;

/**
 * Null for a plain upload. A file is a contract once it was signed here or has dates: ongoing through its last day,
 * and with no last day until someone marks it ended. Days are `YYYY-MM-DD`.
 */
export const getFileStatus = (
  {
    signedAt,
    startsOn,
    endsOn,
    endedAt,
  }: {
    signedAt: Date | null;
    startsOn: string | null;
    endsOn: string | null;
    endedAt: Date | null;
  },
  today: string,
): FileStatus | null => {
  if (endedAt !== null || (endsOn !== null && endsOn < today)) {
    return "ended";
  }

  return signedAt === null && startsOn === null && endsOn === null ? null : "ongoing";
};

type StatusOfFile = {
  status: FileStatus | null;
  envelopeStatus: DocumentStatus | null;
};

type SigningOfFile = Pick<StatusOfFile, "envelopeStatus"> & {
  signedCount: number;
  signerCount: number;
};

/** How its request for signatures stands, or once that is signed, how the contract does. Null for a plain upload. */
export const getShownStatus = ({ status, envelopeStatus }: StatusOfFile) => {
  if (envelopeStatus !== null && envelopeStatus !== "COMPLETED") {
    return REQUEST_STATUSES[envelopeStatus];
  }

  return status && FILE_STATUSES[status];
};

/** Everyone has signed. Its request stays pending a little longer, while the signed PDF is made. */
export const isSignedByAll = ({ envelopeStatus, signedCount, signerCount }: SigningOfFile) =>
  envelopeStatus === "COMPLETED" ||
  (envelopeStatus === "PENDING" && signerCount > 0 && signedCount === signerCount);

/** Every word search finds a file's status by. */
export const getStatusWords = (file: StatusOfFile & SigningOfFile) => [
  file.status && FILE_STATUSES[file.status].label,
  getShownStatus(file)?.label,
  isSignedByAll(file) ? "Signed" : null,
  file.envelopeStatus && OTHER_STATUS_WORDS[file.envelopeStatus],
];

/** The day it is at `at` in a time zone, as `YYYY-MM-DD`. */
export const getDay = (at: Date, timeZone: string) =>
  new Date(dayNumber(at.getTime(), timeZone) * DAY_MS).toISOString().slice(0, 10);

/** Days are `YYYY-MM-DD`. */
export const getDaysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

const DAY_MS = 24 * 60 * 60 * 1000;

/** It is a PDF that isn't signed or a bid, and its last request, if there was one, was refused or cancelled. */
export const canRequestSignatures = ({
  isPhoto,
  tenderId,
  signedOn,
  envelopeStatus,
}: {
  isPhoto: boolean;
  tenderId: string | null;
  signedOn: string | null;
  envelopeStatus: DocumentStatus | null;
}) =>
  !isPhoto &&
  tenderId === null &&
  signedOn === null &&
  (envelopeStatus === null || envelopeStatus === "REJECTED" || envelopeStatus === "CANCELLED");

/** Its last request is a draft or out for signing, so its fields are still to be filled in. */
export const isBeingSigned = ({ envelopeStatus }: Pick<StatusOfFile, "envelopeStatus">) =>
  envelopeStatus === "DRAFT" || envelopeStatus === "PENDING";
