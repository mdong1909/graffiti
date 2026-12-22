import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import {
  DocumentStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { and, eq, gt, isNull, lte, ne, or } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, recipients as recipientsTable } from "../../../../db/schema/index";
import type { TSendSigningRemindersSweepJobDefinition } from "./send-signing-reminders-sweep.server";

export const run = async ({
  io,
}: {
  payload: TSendSigningRemindersSweepJobDefinition;
  io: JobRunIO;
}) => {
  const recipients = await io.runTask("find-recipients-needing-reminders", async () => {
    const now = new Date();

    return await db
      .select({
        id: recipientsTable.id,
      })
      .from(recipientsTable)
      .innerJoin(envelopes, eq(envelopes.id, recipientsTable.envelopeId))
      .where(
        and(
          lte(recipientsTable.nextReminderAt, now),
          eq(recipientsTable.signingStatus, SigningStatus.NOT_SIGNED),
          eq(recipientsTable.sendStatus, SendStatus.SENT),
          ne(recipientsTable.role, RecipientRole.CC),
          // Skip recipients whose signing deadline has passed. `expiresAt`
          // is the source of truth — the expiration sweep asynchronously
          // sets `expirationNotifiedAt`, so filtering on `expiresAt` also
          // covers the window before the expiration sweep runs.
          or(isNull(recipientsTable.expiresAt), gt(recipientsTable.expiresAt, now)),
          eq(envelopes.status, DocumentStatus.PENDING),
          isNull(envelopes.deletedAt),
        ),
      )
      .limit(1000);
  });

  if (recipients.length === 0) {
    io.logger.info("No recipients need signing reminders");
    return;
  }

  io.logger.info(`Found ${recipients.length} recipients needing signing reminders`);

  await Promise.allSettled(
    recipients.map(async (recipient) => {
      await io.triggerJob(`process-signing-reminder-${recipient.id}`, {
        name: "internal.process-signing-reminder",
        payload: {
          recipientId: recipient.id,
        },
      });
    }),
  );
};
