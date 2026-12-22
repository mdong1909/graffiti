import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { DocumentStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, isNull, lte, notInArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, recipients } from "../../../../db/schema/index";
import type { TExpireRecipientsSweepJobDefinition } from "./expire-recipients-sweep.server";

export const run = async ({
  io,
}: {
  payload: TExpireRecipientsSweepJobDefinition;
  io: JobRunIO;
}) => {
  const expiredRecipients = await io.runTask("find-expired-recipients", async () => {
    const now = new Date();

    return await db
      .select({
        id: recipients.id,
      })
      .from(recipients)
      .innerJoin(envelopes, eq(envelopes.id, recipients.envelopeId))
      .where(
        and(
          lte(recipients.expiresAt, now),
          isNull(recipients.expirationNotifiedAt),
          notInArray(recipients.signingStatus, [SigningStatus.SIGNED, SigningStatus.REJECTED]),
          eq(envelopes.status, DocumentStatus.PENDING),
        ),
      )
      .limit(1000); // Limit to 1000 to avoid long-running jobs. Will be picked up in the next run if there are more.
  });

  if (expiredRecipients.length === 0) {
    io.logger.info("No expired recipients found");
    return;
  }

  io.logger.info(`Found ${expiredRecipients.length} expired recipients`);

  await Promise.allSettled(
    expiredRecipients.map(async (recipient) => {
      await io.triggerJob(`process-recipient-expired-${recipient.id}`, {
        name: "internal.process-recipient-expired",
        payload: {
          recipientId: recipient.id,
        },
      });
    }),
  );
};
