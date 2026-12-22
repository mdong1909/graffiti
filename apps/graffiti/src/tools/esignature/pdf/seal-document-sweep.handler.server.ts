import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import {
  DocumentStatus,
  EnvelopeType,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { and, eq, exists, gt, isNull, ne, notExists, or, sql } from "drizzle-orm";
import { DateTime } from "luxon";

import { db } from "../../../../db/client";
import { envelopes, recipients } from "../../../../db/schema/index";
import type { TSealDocumentSweepJobDefinition } from "./seal-document-sweep.server";

export const run = async ({ io }: { payload: TSealDocumentSweepJobDefinition; io: JobRunIO }) => {
  // Find all PENDING envelopes that should have been sealed but weren't.
  //
  // A document is ready to seal when either:
  //   1. All recipients are SIGNED or have role CC (normal completion)
  //   2. Any recipient has REJECTED (rejection triggers immediate seal)
  //
  // We only look at documents where the last action was between 15 minutes
  // and 6 hours ago. The lower bound avoids racing with the normal seal-document
  // job that fires on completion. The upper bound stops us from endlessly retrying
  // documents that are stuck due to a deeper issue (e.g. corrupt PDF).
  const unsealedEnvelopes = await io.runTask("find-unsealed-envelopes", async () => {
    const now = DateTime.now();
    const fifteenMinutesAgo = now.minus({ minutes: 15 }).toJSDate();
    const sixHoursAgo = now.minus({ hours: 6 }).toJSDate();

    return await db
      .select({
        id: envelopes.id,
      })
      .from(envelopes)
      .where(
        and(
          eq(envelopes.status, DocumentStatus.PENDING),
          eq(envelopes.type, EnvelopeType.DOCUMENT),
          isNull(envelopes.deletedAt),
          // Ensure there is at least one recipient.
          exists(
            db
              .select({ one: sql`1` })
              .from(recipients)
              .where(eq(recipients.envelopeId, envelopes.id)),
          ),
          // Document is ready to seal: all recipients are SIGNED/CC, or any recipient REJECTED.
          or(
            // Case 1: All recipients are either SIGNED or CC.
            notExists(
              db
                .select({ one: sql`1` })
                .from(recipients)
                .where(
                  and(
                    eq(recipients.envelopeId, envelopes.id),
                    ne(recipients.signingStatus, SigningStatus.SIGNED),
                    ne(recipients.role, RecipientRole.CC),
                  ),
                ),
            ),
            // Case 2: Any recipient has rejected.
            exists(
              db
                .select({ one: sql`1` })
                .from(recipients)
                .where(
                  and(
                    eq(recipients.envelopeId, envelopes.id),
                    eq(recipients.signingStatus, SigningStatus.REJECTED),
                  ),
                ),
            ),
          ),
          // Exclude envelopes where a recipient signed/rejected within the last 15 minutes
          // to avoid racing with the standard completion flow.
          notExists(
            db
              .select({ one: sql`1` })
              .from(recipients)
              .where(
                and(
                  eq(recipients.envelopeId, envelopes.id),
                  gt(recipients.signedAt, fifteenMinutesAgo),
                ),
              ),
          ),
          // Exclude envelopes where all activity is older than 6 hours.
          // These are likely stuck due to a deeper issue and should not be retried.
          exists(
            db
              .select({ one: sql`1` })
              .from(recipients)
              .where(
                and(eq(recipients.envelopeId, envelopes.id), gt(recipients.signedAt, sixHoursAgo)),
              ),
          ),
        ),
      )
      .limit(100);
  });

  if (unsealedEnvelopes.length === 0) {
    io.logger.info("No unsealed documents found");
    return;
  }

  io.logger.info(`Found ${unsealedEnvelopes.length} unsealed documents`);

  await Promise.allSettled(
    unsealedEnvelopes.map(async (envelope) => {
      io.logger.info(`Triggering seal for document ${envelope.id}`);

      await io.triggerJob(`seal-document-${envelope.id}`, {
        name: "internal.seal-document",
        payload: {
          envelopeId: envelope.id,
          isResealing: true,
        },
      });
    }),
  );
};
