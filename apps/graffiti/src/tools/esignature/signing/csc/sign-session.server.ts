import { toBuffer } from "@graffiti/server/buffer.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { IdentityConfirmationMethod } from "@graffiti/shared/records/enums.ts";
import { ZCscSessionItemsSchema } from "@graffiti/shared/types/csc-session.ts";
import type { TCscSessionItems } from "@graffiti/shared/types/csc-session.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../../../db/client";
import type { Db, Tx } from "../../../../../db/client";
import { cscSessions } from "../../../../../db/schema/index";

/**
 * DB helpers for `CscSession` — the per-recipient transient row that bridges
 * prep, the credential-scope OAuth round-trip, and the sync sign mutation.
 *
 * Four operations cover the spec's lifecycle:
 *
 * - {@link upsertCscSession} — prep time; clears any prior SAD by writing
 *   `encryptedSad = null` so a re-clicked Sign starts fresh.
 * - {@link updateCscSessionWithSad} — credential-scope callback; sets the
 *   SAD + its TSP-asserted expiry.
 * - {@link loadCscSession} — authorize route, signing-page loader, sync
 *   mutation. Returns null on missing (cookie referenced a deleted session).
 * - {@link consumeCscSession} — sync mutation success path; single-use delete
 *   returning the consumed row so the caller can use its data post-deletion.
 *
 * `itemsJson` is parsed through `ZCscSessionItemsSchema` on every read so the
 * caller works with typed {@link TCscSessionItems}.
 */

export type CscSessionRow = {
  id: string;
  recipientId: number;
  envelopeId: string;
  signingTime: Date;
  items: TCscSessionItems;
  encryptedSad: Uint8Array | null;
  sadExpiresAt: Date | null;
  confirmedWith: IdentityConfirmationMethod | null;
  createdAt: Date;
};

type UpsertCscSessionInput = {
  recipientId: number;
  envelopeId: string;
  signingTime: Date;
  items: TCscSessionItems;
  confirmedWith: IdentityConfirmationMethod | null;
};

/**
 * Create or refresh the per-recipient session row at prep time. The recipient
 * has at most one in-flight session (`@@unique([recipientId])`); re-clicking
 * Sign overwrites prior `itemsJson` + clears `encryptedSad` / `sadExpiresAt`
 * so the next credential-scope callback starts from a clean SAD slot.
 */
export const upsertCscSession = async (
  client: Db | Tx,
  input: UpsertCscSessionInput,
): Promise<CscSessionRow> => {
  const { recipientId, envelopeId, signingTime, items, confirmedWith } = input;

  const values = {
    envelopeId,
    signingTime,
    itemsJson: items,
    encryptedSad: null,
    sadExpiresAt: null,
    confirmedWith,
  };

  const [row] = await client
    .insert(cscSessions)
    .values({
      recipientId,
      ...values,
    })
    .onConflictDoUpdate({
      target: cscSessions.recipientId,
      set: values,
    })
    .returning();

  return toCscSessionRow(row);
};

type UpdateCscSessionWithSadInput = {
  sessionId: string;
  encryptedSad: Uint8Array;
  sadExpiresAt: Date;
};

/**
 * Stamp the credential-scope SAD onto an existing session at the OAuth
 * callback. Throws when the session id was already consumed or never existed
 * — that's a flow-state bug the caller must surface, not silently skip.
 */
export const updateCscSessionWithSad = async (
  input: UpdateCscSessionWithSadInput,
): Promise<CscSessionRow> => {
  const { sessionId, encryptedSad, sadExpiresAt } = input;

  const [row] = await db
    .update(cscSessions)
    .set({
      encryptedSad: toBuffer(encryptedSad),
      sadExpiresAt,
    })
    .where(eq(cscSessions.id, sessionId))
    .returning();

  if (!row) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `CSC session "${sessionId}" not found at SAD attach time.`,
    });
  }

  return toCscSessionRow(row);
};

/**
 * Fetch a session by id. Returns `null` when the row is absent — callers MUST
 * handle the missing case (cookie outliving the row is a normal terminal
 * outcome, not an error).
 */
export const loadCscSession = async (sessionId: string): Promise<CscSessionRow | null> => {
  const row = await db.query.cscSessions.findFirst({
    where: eq(cscSessions.id, sessionId),
  });

  return row ? toCscSessionRow(row) : null;
};

/**
 * Atomically delete the session row and return its parsed contents. Used by
 * the sync mutation's success path so the caller still has the session data
 * for post-sign side effects (the audit log).
 *
 * Throws `NOT_FOUND` when the row is already gone — semantically distinct
 * from {@link loadCscSession}'s nullable return because consume is the
 * success-path single-use closer; a missing row at that point means another
 * branch raced to consume and the caller should not double-count.
 */
export const consumeCscSession = async (sessionId: string, tx?: Tx): Promise<CscSessionRow> => {
  const client = tx ?? db;

  const [row] = await client.delete(cscSessions).where(eq(cscSessions.id, sessionId)).returning();

  if (!row) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `CSC session "${sessionId}" already consumed or never existed.`,
    });
  }

  return toCscSessionRow(row);
};

/**
 * Project a raw `CscSession` row into the helper's parsed shape. Throws
 * on `itemsJson` parse failure — that's a data-integrity issue, not a
 * recoverable runtime case.
 */
const toCscSessionRow = (row: {
  id: string;
  recipientId: number;
  envelopeId: string;
  signingTime: Date;
  itemsJson: unknown;
  encryptedSad: Uint8Array | null;
  sadExpiresAt: Date | null;
  confirmedWith: IdentityConfirmationMethod | null;
  createdAt: Date;
}): CscSessionRow => {
  const items = ZCscSessionItemsSchema.parse(row.itemsJson);

  return {
    id: row.id,
    recipientId: row.recipientId,
    envelopeId: row.envelopeId,
    signingTime: row.signingTime,
    items,
    encryptedSad: row.encryptedSad,
    sadExpiresAt: row.sadExpiresAt,
    confirmedWith: row.confirmedWith,
    createdAt: row.createdAt,
  };
};
