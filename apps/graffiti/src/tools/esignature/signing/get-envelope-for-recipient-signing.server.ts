import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  DocumentSigningOrder,
  DocumentStatus,
  EnvelopeType,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { DocumentMetaSchema } from "@graffiti/shared/records/rows.ts";
import { EnvelopeItemSchema } from "@graffiti/shared/records/rows.ts";
import { EnvelopeSchema } from "@graffiti/shared/records/rows.ts";
import { SignatureSchema } from "@graffiti/shared/records/rows.ts";
import { TeamSchema } from "@graffiti/shared/records/rows.ts";
import { UserSchema } from "@graffiti/shared/records/rows.ts";
import { ZEnvelopeContentSchema } from "@graffiti/shared/types/envelope-content.ts";
import { ZFieldSchema } from "@graffiti/shared/types/field.ts";
import { ZRecipientLiteSchema } from "@graffiti/shared/types/recipient.ts";
import { ZSignatureLevelSchema } from "@graffiti/shared/types/signature-level.ts";
import { isTspEnvelope } from "@graffiti/shared/types/signature-level.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import {
  getNextDictatableRecipient,
  isRecipientTurnBySigningOrder,
} from "@graffiti/shared/utils/recipient-groups.ts";
import { isRecipientExpired } from "@graffiti/shared/utils/recipients.ts";
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";

import { db } from "../../../../db/client";
import { envelopes, fields, recipients, signatures } from "../../../../db/schema/index";
import { getTeamSettings } from "../../../server/team/get-team-settings";
import { assertSenderNotDisabled } from "../../../server/user/assert-user-not-disabled";
import { findSigner } from "./signer-account.server";

export type GetRecipientEnvelopeByTokenOptions = {
  token: string;
};

const ZEnvelopeForSigningResponse = z.object({
  envelope: EnvelopeSchema.pick({
    type: true,
    status: true,
    id: true,
    completedAt: true,
    updatedAt: true,
    deletedAt: true,
    title: true,
    authOptions: true,
    userId: true,
    teamId: true,
    signatureLevel: true,
  }).extend({
    documentMeta: DocumentMetaSchema.pick({
      signingOrder: true,
      distributionMethod: true,
      timezone: true,
      dateFormat: true,
      redirectUrl: true,
      typedSignatureEnabled: true,
      uploadSignatureEnabled: true,
      drawSignatureEnabled: true,
      allowDictateNextSigner: true,
      allowDocumentRejection: true,
      language: true,
    }),
    recipients: ZRecipientLiteSchema.pick({
      id: true,
      role: true,
      signingStatus: true,
      email: true,
      name: true,
      documentDeletedAt: true,
      expiresAt: true,
      expirationNotifiedAt: true,
      signedAt: true,
      authOptions: true,
      signingOrder: true,
      rejectionReason: true,
    })
      .extend({
        fields: ZFieldSchema.extend({
          signature: SignatureSchema.pick({
            signatureImageAsBase64: true,
            typedSignature: true,
          }).nullish(),
        }).array(),
      })
      .array(),

    contents: ZEnvelopeContentSchema.array(),

    envelopeItems: EnvelopeItemSchema.pick({
      envelopeId: true,
      id: true,
      title: true,
      order: true,
      documentDataId: true,
    }).array(),

    team: TeamSchema.pick({
      id: true,
      name: true,
    }),
    user: UserSchema.pick({
      name: true,
      email: true,
    }),
  }),

  /**
   * The recipient that is currently signing.
   */
  recipient: ZRecipientLiteSchema.pick({
    id: true,
    role: true,
    envelopeId: true,
    readStatus: true,
    sendStatus: true,
    signingStatus: true,
    email: true,
    name: true,
    documentDeletedAt: true,
    expiresAt: true,
    expirationNotifiedAt: true,
    signedAt: true,
    authOptions: true,
    token: true,
    signingOrder: true,
    rejectionReason: true,
  }).extend({
    directToken: z.string().nullish(),
    fields: ZFieldSchema.extend({
      signature: SignatureSchema.nullish(),
    }).array(),
  }),
  recipientSignature: SignatureSchema.pick({
    signatureImageAsBase64: true,
    typedSignature: true,
  }).nullable(),

  isCompleted: z.boolean(),
  isRejected: z.boolean(),
  isExpired: z.boolean(),
  isRecipientsTurn: z.boolean(),

  sender: z.object({
    email: z.string(),
    name: z.string(),
  }),

  settings: z.object({
    includeSenderDetails: z.boolean(),
  }),
});

export type EnvelopeForSigningResponse = z.infer<typeof ZEnvelopeForSigningResponse>;

/**
 * Get all the values and details for an envelope that a recipient requires
 * to sign an envelope.
 *
 * Do not overexpose any information that the recipient should not have. Whether the viewer may use the link is the
 * caller's to check first (`findRecipientAccess`).
 */
export const getEnvelopeForRecipientSigning = async ({
  token,
}: GetRecipientEnvelopeByTokenOptions): Promise<EnvelopeForSigningResponse> => {
  if (!token) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Missing token",
    });
  }

  const envelope = await db.query.envelopes.findFirst({
    where: and(
      eq(envelopes.type, EnvelopeType.DOCUMENT),
      ne(envelopes.status, DocumentStatus.DRAFT),
      inArray(
        envelopes.id,
        db
          .select({ envelopeId: recipients.envelopeId })
          .from(recipients)
          .where(eq(recipients.token, token)),
      ),
    ),
    with: {
      user: {
        columns: {
          id: true,
          email: true,
          name: true,
        },
      },
      documentMeta: true,
      contents: true,
      recipients: {
        with: {
          fields: {
            with: {
              signature: true,
            },
          },
        },
        orderBy: asc(recipients.signingOrder),
      },
      envelopeItems: true,
      team: {
        columns: {
          id: true,
          name: true,
        },
        with: {
          teamEmail: true,
          teamGlobalSettings: {
            columns: {
              includeSigningCertificate: true,
            },
          },
        },
      },
    },
  });

  const recipient = (envelope?.recipients || []).find((r) => r.token === token);

  if (!envelope || !recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope not found",
    });
  }

  if (envelope.envelopeItems.length === 0) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope has no items",
    });
  }

  // A finished document outlives its sender's membership, so its recipients can still open it.
  if (!isDocumentCompleted(envelope.status)) {
    await assertSenderNotDisabled({ userId: envelope.userId });
  }

  const settings = await getTeamSettings({ teamId: envelope.teamId });

  // Get the signature if they have put it in already.
  const [recipientSignature = null] = await db
    .select({
      id: signatures.id,
      recipientId: signatures.recipientId,
      signatureImageAsBase64: signatures.signatureImageAsBase64,
      typedSignature: signatures.typedSignature,
    })
    .from(signatures)
    .innerJoin(fields, eq(signatures.fieldId, fields.id))
    .where(and(eq(fields.recipientId, recipient.id), eq(fields.envelopeId, envelope.id)))
    .limit(1);

  const isRecipientsTurn =
    envelope.documentMeta.signingOrder !== DocumentSigningOrder.SEQUENTIAL ||
    isRecipientTurnBySigningOrder(envelope.recipients, recipient, {
      strictlySequential: isTspEnvelope(envelope),
    });

  // Someone with an account keeps the contract sent to them. The page then looks as it does when the sender did not
  // allow it, so it does not say why.
  const nextRecipient = getNextDictatableRecipient({
    recipients: envelope.recipients,
    currentRecipientId: recipient.id,
  });

  const allowDictateNextSigner =
    envelope.documentMeta.allowDictateNextSigner &&
    nextRecipient !== null &&
    (await findSigner(db, { recipient: nextRecipient, teamId: envelope.teamId })).type === "LINK";

  const sender = settings.includeSenderDetails
    ? {
        email: envelope.user.email,
        name: envelope.user.name || "",
      }
    : {
        email: envelope.team.teamEmail?.email || "",
        name: envelope.team.name || "",
      };

  return ZEnvelopeForSigningResponse.parse({
    envelope: {
      ...envelope,
      documentMeta: {
        ...envelope.documentMeta,
        allowDictateNextSigner,
      },
      // Null is rejected by the response schema parse, as it was before the Drizzle migration.
      authOptions: envelope.authOptions,
      signatureLevel: ZSignatureLevelSchema.parse(envelope.signatureLevel),
    },
    recipient,
    recipientSignature,
    isRecipientsTurn,
    isCompleted:
      recipient.signingStatus === SigningStatus.SIGNED ||
      envelope.status === DocumentStatus.COMPLETED,
    isRejected:
      recipient.signingStatus === SigningStatus.REJECTED ||
      envelope.status === DocumentStatus.REJECTED,
    isExpired: isRecipientExpired(recipient),
    sender,
    settings: {
      includeSenderDetails: settings.includeSenderDetails,
    },
  } satisfies EnvelopeForSigningResponse);
};
