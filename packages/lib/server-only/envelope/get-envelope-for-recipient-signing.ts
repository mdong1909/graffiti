import { db } from '@graffiti/db';
import { DocumentSigningOrder, DocumentStatus, EnvelopeType, SigningStatus } from '@graffiti/db/enums';
import { envelopes, fields, recipients, signatures } from '@graffiti/db/schema';
import { DocumentMetaSchema } from '@graffiti/db/zod';
import { EnvelopeItemSchema } from '@graffiti/db/zod';
import { EnvelopeSchema } from '@graffiti/db/zod';
import { SignatureSchema } from '@graffiti/db/zod';
import { TeamSchema } from '@graffiti/db/zod';
import { UserSchema } from '@graffiti/db/zod';
import { and, asc, eq, inArray, ne } from 'drizzle-orm';
import { z } from 'zod';

import { ZSignatureLevelSchema } from '../../types/signature-level';

import { AppError, AppErrorCode } from '../../errors/app-error';
import type { TDocumentAuthMethods } from '../../types/document-auth';
import { ZEnvelopeContentSchema } from '../../types/envelope-content';
import { ZEnvelopeFieldSchema, ZFieldSchema } from '../../types/field';
import { ZRecipientLiteSchema } from '../../types/recipient';
import { isTspEnvelope } from '../../types/signature-level';
import { isRecipientTurnBySigningOrder } from '../../utils/recipient-groups';
import { isRecipientExpired } from '../../utils/recipients';
import { isRecipientAuthorized } from '../document/is-recipient-authorized';
import { getTeamSettings } from '../team/get-team-settings';
import { assertSenderNotDisabled } from '../user/assert-user-not-disabled';

export type GetRecipientEnvelopeByTokenOptions = {
  token: string;
  userId?: number;
  accessAuth?: TDocumentAuthMethods;
};

export const ZEnvelopeForSigningResponse = z.object({
  envelope: EnvelopeSchema.pick({
    type: true,
    status: true,
    id: true,
    secondaryId: true,
    internalVersion: true,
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
      expired: true, //!: deprecated Not in use. To be removed in a future migration.
      expiresAt: true,
      expirationNotifiedAt: true,
      signedAt: true,
      authOptions: true,
      signingOrder: true,
      rejectionReason: true,
    })
      .extend({
        fields: ZEnvelopeFieldSchema.extend({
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
    fields: ZFieldSchema.omit({
      documentId: true,
      templateId: true,
    })
      .extend({
        signature: SignatureSchema.nullish(),
      })
      .array(),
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
    brandingEnabled: z.boolean(),
    brandingLogo: z.string(),
  }),
});

export type EnvelopeForSigningResponse = z.infer<typeof ZEnvelopeForSigningResponse>;

/**
 * Get all the values and details for an envelope that a recipient requires
 * to sign an envelope.
 *
 * Do not overexpose any information that the recipient should not have.
 */
export const getEnvelopeForRecipientSigning = async ({
  token,
  userId,
  accessAuth,
}: GetRecipientEnvelopeByTokenOptions): Promise<EnvelopeForSigningResponse> => {
  if (!token) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Missing token',
    });
  }

  const envelope = await db.query.envelopes.findFirst({
    where: and(
      eq(envelopes.type, EnvelopeType.DOCUMENT),
      ne(envelopes.status, DocumentStatus.DRAFT),
      inArray(
        envelopes.id,
        db.select({ envelopeId: recipients.envelopeId }).from(recipients).where(eq(recipients.token, token)),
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
      message: 'Envelope not found',
    });
  }

  if (envelope.envelopeItems.length === 0) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Envelope has no items',
    });
  }

  await assertSenderNotDisabled({ userId: envelope.userId });

  const documentAccessValid = await isRecipientAuthorized({
    type: 'ACCESS',
    documentAuthOptions: envelope.authOptions,
    recipient,
    userId,
    authOptions: accessAuth,
  });

  if (!documentAccessValid) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'Invalid access values',
    });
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
    isRecipientTurnBySigningOrder(envelope.recipients, recipient, { strictlySequential: isTspEnvelope(envelope) });

  const sender = settings.includeSenderDetails
    ? {
        email: envelope.user.email,
        name: envelope.user.name || '',
      }
    : {
        email: envelope.team.teamEmail?.email || '',
        name: envelope.team.name || '',
      };

  return ZEnvelopeForSigningResponse.parse({
    envelope: {
      ...envelope,
      // Null is rejected by the response schema parse, as it was before the Drizzle migration.
      authOptions: envelope.authOptions as EnvelopeForSigningResponse['envelope']['authOptions'],
      signatureLevel: ZSignatureLevelSchema.parse(envelope.signatureLevel),
    },
    recipient,
    recipientSignature,
    isRecipientsTurn,
    isCompleted: recipient.signingStatus === SigningStatus.SIGNED || envelope.status === DocumentStatus.COMPLETED,
    isRejected: recipient.signingStatus === SigningStatus.REJECTED || envelope.status === DocumentStatus.REJECTED,
    isExpired: isRecipientExpired(recipient),
    sender,
    settings: {
      includeSenderDetails: settings.includeSenderDetails,
      brandingEnabled: settings.brandingEnabled,
      brandingLogo: settings.brandingLogo,
    },
  } satisfies EnvelopeForSigningResponse);
};
