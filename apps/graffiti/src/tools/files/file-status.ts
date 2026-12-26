import type { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { dayNumber } from "@graffiti/shared/time/time.ts";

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

type SigningOfFile = {
  signedOn: string | null;
  envelopeStatus: DocumentStatus | null;
  signedCount: number;
  signerCount: number;
};

/** How its request for signatures stands. Null for a plain upload. */
export const getShownStatus = ({
  signedOn,
  envelopeStatus,
}: Pick<SigningOfFile, "signedOn" | "envelopeStatus">) => {
  if (signedOn !== null || envelopeStatus === "COMPLETED") {
    return SIGNED;
  }

  return envelopeStatus && REQUEST_STATUSES[envelopeStatus];
};

const SIGNED = { label: "Signed", tone: "positive" } as const;

/** Everyone has signed. Its request stays pending a little longer, while the signed PDF is made. */
export const isSignedByAll = ({
  envelopeStatus,
  signedCount,
  signerCount,
}: Omit<SigningOfFile, "signedOn">) =>
  envelopeStatus === "COMPLETED" ||
  (envelopeStatus === "PENDING" && signerCount > 0 && signedCount === signerCount);

/** Every word search finds a file's status by. */
export const getStatusWords = (file: SigningOfFile) => [
  getShownStatus(file)?.label,
  isSignedByAll(file) ? SIGNED.label : null,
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
export const isBeingSigned = ({ envelopeStatus }: Pick<SigningOfFile, "envelopeStatus">) =>
  envelopeStatus === "DRAFT" || envelopeStatus === "PENDING";
