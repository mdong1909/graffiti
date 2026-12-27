import { DocumentStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { findWhoseTurn } from "@graffiti/shared/utils/recipient-groups.ts";
import { isRecipientExpired } from "@graffiti/shared/utils/recipients.ts";
import { and, eq, exists, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import { recipients } from "../../../db/schema/index";
import { defineAsks } from "../define-asks";

/** The contracts someone can sign now. */
export const signatureAsks = defineAsks({
  kind: "esignature.yourTurn",
  find: async ({ estateId, userId }) => {
    const contracts = await db.query.envelopes.findMany({
      columns: {
        id: true,
        title: true,
        signatureLevel: true,
        createdAt: true,
      },
      with: {
        documentMeta: {
          columns: {
            signingOrder: true,
          },
        },
        recipients: true,
      },
      where: (envelope) =>
        and(
          eq(envelope.estateId, estateId),
          eq(envelope.status, DocumentStatus.PENDING),
          isNull(envelope.deletedAt),
          exists(
            db
              .select({
                id: recipients.id,
              })
              .from(recipients)
              .where(
                and(
                  eq(recipients.envelopeId, envelope.id),
                  eq(recipients.userId, userId),
                  eq(recipients.signingStatus, SigningStatus.NOT_SIGNED),
                ),
              ),
          ),
        ),
    });

    return contracts.flatMap((contract) => {
      // One refusal ends it for everyone, and it stays pending until its PDF is sealed.
      if (
        contract.recipients.some(({ signingStatus }) => signingStatus === SigningStatus.REJECTED)
      ) {
        return [];
      }

      const mine = findWhoseTurn(contract).find(
        (recipient) => recipient.userId === userId && !isRecipientExpired(recipient),
      );

      return mine
        ? {
            thingId: contract.id,
            title: contract.title,
            reason: "Your turn to sign",
            action: "Sign",
            href: `/sign/${mine.token}`,
            at: (mine.sentAt ?? contract.createdAt).getTime(),
          }
        : [];
    });
  },
});
