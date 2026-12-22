import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { match } from "ts-pattern";

import type { Tx } from "../../../../db/client";
import { lockEnvelope } from "./lock-envelope.server";

/**
 * Refuses unless the envelope is still a draft. What people sign is fixed once it is sent, for every role: its files,
 * contents, signers, fields, attachments and signing settings.
 */
export const assertEnvelopeIsDraft = ({ status }: { status: DocumentStatus }) => {
  if (status === DocumentStatus.DRAFT) {
    return;
  }

  const code = match(status)
    .with(DocumentStatus.PENDING, () => AppErrorCode.ENVELOPE_LOCKED)
    .with(DocumentStatus.COMPLETED, () => AppErrorCode.ENVELOPE_COMPLETED)
    .with(DocumentStatus.REJECTED, () => AppErrorCode.ENVELOPE_REJECTED)
    .with(DocumentStatus.CANCELLED, () => AppErrorCode.ENVELOPE_CANCELLED)
    .exhaustive();

  throw new AppError(code, {
    message: `The document can only be changed while it is a draft (current status: ${status})`,
  });
};

/**
 * Locks the envelope (`lockEnvelope`, so it must be the first statement of the transaction) and refuses unless it is
 * still a draft. Every write to what people sign goes through this: a check made before the lock misses a send that
 * commits in between.
 */
export const lockDraftEnvelope = async (tx: Tx, envelopeId: string) => {
  const envelope = await lockEnvelope(tx, envelopeId);

  assertEnvelopeIsDraft(envelope);

  return envelope;
};
