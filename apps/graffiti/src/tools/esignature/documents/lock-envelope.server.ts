import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { eq, sql } from "drizzle-orm";

import type { Tx } from "../../../../db/client";
import { envelopes } from "../../../../db/schema/index";

// Shorter than the 10s interactive transaction timeout, so a request
// queued behind a slow holder fails with a 409 here rather than with a 500 from the transaction
// timeout, and still has time for its own writes once it gets the lock.
const ENVELOPE_LOCK_TIMEOUT = "5s";

const POSTGRES_LOCK_NOT_AVAILABLE = "55P03";

const isLockNotAvailable = (error: unknown) => {
  let current: unknown = error;

  while (typeof current === "object" && current !== null) {
    if ((current as { code?: unknown }).code === POSTGRES_LOCK_NOT_AVAILABLE) {
      return true;
    }

    current = (current as { cause?: unknown }).cause;
  }

  return false;
};

type LockedEnvelope = {
  id: string;
  status: DocumentStatus;
  authOptions: typeof envelopes.$inferSelect.authOptions;
  signatureLevel: string;
  deletedAt: Date | null;
};

/**
 * Locks the envelope row until the transaction ends and returns its current state. Signing,
 * completing, rejecting, sending and authoring all take it, so they run one at a time per
 * envelope. Anything read before the lock may be stale: decide from reads made after it.
 *
 * `FOR NO KEY UPDATE`, not `FOR UPDATE`: inserting a row which references the envelope (audit
 * logs, fields, recipients) takes `FOR KEY SHARE` on it, which `FOR UPDATE` blocks. That
 * deadlocked a field update with a signer holding the envelope.
 *
 * Must be the first statement of the transaction, and the only way an envelope row is locked.
 * A later lock or a second lock mode can deadlock, and a raw lock has no timeout.
 */
export const lockEnvelope = async (tx: Tx, envelopeId: string): Promise<LockedEnvelope> => {
  await tx.execute(sql`SELECT set_config('lock_timeout', ${ENVELOPE_LOCK_TIMEOUT}, true)`);

  const rows = await tx
    .select({
      id: envelopes.id,
      status: envelopes.status,
      authOptions: envelopes.authOptions,
      signatureLevel: envelopes.signatureLevel,
      deletedAt: envelopes.deletedAt,
    })
    .from(envelopes)
    .where(eq(envelopes.id, envelopeId))
    .for("no key update")
    .catch((error: unknown) => {
      if (isLockNotAvailable(error)) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message: `Envelope ${envelopeId} is being changed by another request, try again`,
          statusCode: 409,
        });
      }

      throw error;
    });

  // The timeout is only meant for this lock. A lock timeout raised by a later query of the
  // transaction would not be mapped to a 409 and would surface as a 500.
  await tx.execute(sql`SET LOCAL lock_timeout TO DEFAULT`);

  const envelope = rows[0];

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `Envelope ${envelopeId} not found`,
    });
  }

  return envelope;
};
