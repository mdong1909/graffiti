import { DocumentSigningOrder, SendStatus } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { recipients, documentAuditLogs, documentMetas } from "@graffiti/db/schema";
import { seedPendingDocumentWithFullFields } from "@graffiti/db/seed/documents";
import { seedTestEmail, seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/lib/types/document-audit-logs";
import { and, eq } from "drizzle-orm";

import { expectDevInboxMessageCount } from "../../fixtures/dev-inbox";
import { completeDocumentWithTokenViaApi } from "../../fixtures/signing";
import { expect, test } from "../../fixtures/test";

/**
 * Dictation lets a signer rewrite who signs next. It cannot be allowed to
 * operate on a signing group, for two reasons the server enforces separately:
 *
 *   1. The next step must hold exactly one recipient (`nextGroup.length === 1`),
 *      otherwise there is no single "next signer" to rewrite.
 *   2. A signer whose own step is still pending (a peer has not signed) does not
 *      advance the flow at all, so they never reach the dictation branch.
 *
 * Both are silent — passing `nextSigner` into a state that disallows dictation
 * is ignored rather than rejected — which is exactly why they need asserting.
 * The existing dictation specs all drive the UI and none use a grouped step.
 */

// The dev inbox outlives a run, so each test dictates its own address.
const createDictatedSigner = () => ({
  name: "Dictated Signer",
  email: seedTestEmail(),
});

const expectRecipientUpdatedAuditLogCount = async (envelopeId: string, expected: number) => {
  const auditLogs = await db.query.documentAuditLogs.findMany({
    where: and(
      eq(documentAuditLogs.envelopeId, envelopeId),
      eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_UPDATED),
    ),
  });

  expect(auditLogs.length).toBe(expected);
};

// The signing email job marks the recipient as sent once it has run on the app server.
const expectRecipientToBeSent = async (recipientId: number) => {
  await expect
    .poll(
      async () => {
        const recipient = assertFound(
          await db.query.recipients.findFirst({
            where: eq(recipients.id, recipientId),
          }),
          "recipient",
        );

        return {
          sendStatus: recipient.sendStatus,
          hasSentAt: recipient.sentAt !== null,
        };
      },
      { timeout: 15_000 },
    )
    .toEqual({
      sendStatus: SendStatus.SENT,
      hasSentAt: true,
    });
};

const seedDictationDocument = async (signingOrders: Array<number>) => {
  const { user, team } = await seedUser();

  const signers = await Promise.all(signingOrders.map(async () => (await seedUser()).user));

  const { document, recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: signers,
    recipientsCreateOptions: signingOrders.map((signingOrder) => ({
      signingOrder,
      // The seed defaults every recipient to SENT; later steps of a real
      // SEQUENTIAL document are NOT_SENT until their signing request is sent.
      sendStatus: signingOrder === 1 ? SendStatus.SENT : SendStatus.NOT_SENT,
    })),
    // No fields, so completion is not blocked by unsigned required fields.
    fields: [],
  });

  await db
    .update(documentMetas)
    .set({
      signingOrder: DocumentSigningOrder.SEQUENTIAL,
      allowDictateNextSigner: true,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  return signers.map((signer) => {
    const recipient = recipients.find((item) => item.email === signer.email);

    if (!recipient) {
      throw new Error(`Seeded recipient ${signer.email} not found`);
    }

    return recipient;
  });
};

test("[NEXT_RECIPIENT_DICTATION]: dictation is ignored when the next step is a group", async ({
  request,
}) => {
  const dictatedSigner = createDictatedSigner();

  // Steps: 1 = first, 2 = two grouped recipients.
  const [first, groupA, groupB] = await seedDictationDocument([1, 2, 2]);

  await completeDocumentWithTokenViaApi(request, {
    token: first.token,
    envelopeId: first.envelopeId,
    nextSigner: dictatedSigner,
  });

  const groupAAfter = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, groupA.id),
    }),
    "recipient",
  );
  const groupBAfter = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, groupB.id),
    }),
    "recipient",
  );

  // Neither member of the group may be rewritten.
  expect(groupAAfter.email).toBe(groupA.email);
  expect(groupAAfter.name).toBe(groupA.name);
  expect(groupBAfter.email).toBe(groupB.email);
  expect(groupBAfter.name).toBe(groupB.name);

  // The dictated identity must not have leaked onto anyone.
  const dictated = await db.query.recipients.findFirst({
    where: and(
      eq(recipients.envelopeId, first.envelopeId),
      eq(recipients.email, dictatedSigner.email),
    ),
  });

  expect(dictated).toBeUndefined();

  // A rewrite that did not happen must not be recorded as having happened.
  await expectRecipientUpdatedAuditLogCount(first.envelopeId, 0);

  // The group is still activated as normal — only the rewrite is suppressed.
  await expectDevInboxMessageCount(groupA.email, 1);
  await expectRecipientToBeSent(groupA.id);

  await expectDevInboxMessageCount(groupB.email, 1);
  await expectRecipientToBeSent(groupB.id);
});

test("[NEXT_RECIPIENT_DICTATION]: a group member cannot dictate while a peer is still unsigned", async ({
  request,
}) => {
  const dictatedSigner = createDictatedSigner();

  // Steps: 1 = two grouped recipients, 2 = last.
  const [groupA, groupB, last] = await seedDictationDocument([1, 1, 2]);

  // The first member of the group signs while their peer is still outstanding.
  await completeDocumentWithTokenViaApi(request, {
    token: groupA.token,
    envelopeId: groupA.envelopeId,
    nextSigner: dictatedSigner,
  });

  const lastWhilePeerPending = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, last.id),
    }),
    "recipient",
  );

  // The step never unlocked, so there was nothing to dictate.
  expect(lastWhilePeerPending.email).toBe(last.email);
  expect(lastWhilePeerPending.name).toBe(last.name);
  expect(lastWhilePeerPending.sendStatus).toBe(SendStatus.NOT_SENT);
  await expectDevInboxMessageCount(last.email, 0);
  await expectRecipientUpdatedAuditLogCount(groupA.envelopeId, 0);

  // The peer completing the group *does* advance to a single-recipient step,
  // so dictation applies — the positive control for the assertions above.
  await completeDocumentWithTokenViaApi(request, {
    token: groupB.token,
    envelopeId: groupB.envelopeId,
    nextSigner: dictatedSigner,
  });

  const lastAfterGroupComplete = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, last.id),
    }),
    "recipient",
  );

  expect(lastAfterGroupComplete.email).toBe(dictatedSigner.email);
  expect(lastAfterGroupComplete.name).toBe(dictatedSigner.name);
  await expectDevInboxMessageCount(dictatedSigner.email, 1);
  await expectRecipientToBeSent(last.id);
  await expectRecipientUpdatedAuditLogCount(groupA.envelopeId, 1);
});
