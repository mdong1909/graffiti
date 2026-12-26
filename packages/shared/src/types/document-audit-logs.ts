import { z } from "zod";

import { SIGNATURE_DISCLOSURE_VERSIONS } from "../constants/signature-disclosure.ts";
/////////////////////////////////////////////////////////////////////////////////////////////
//
// Be aware that any changes to this file may require migrations since we are storing JSON
// data in the database.
//
/////////////////////////////////////////////////////////////////////////////////////////////
import { FieldType, IdentityConfirmationMethod, RecipientRole } from "../records/enums.ts";
import { ZDocumentAccessAuthTypesSchema } from "./document-auth.ts";

const ZDocumentAuditLogTypeSchema = z.enum([
  // Document actions.
  "EMAIL_SENT",

  // Document modification events.
  "FIELD_CREATED",
  "FIELD_DELETED",
  "FIELD_UPDATED",
  "RECIPIENT_CREATED",
  "RECIPIENT_DELETED",
  "RECIPIENT_UPDATED",
  "RECIPIENT_REPLACED", // When someone takes over from a signer whose account was switched off.

  "ENVELOPE_ITEM_UPDATED",
  "ENVELOPE_ITEM_PDF_REPLACED",

  // Document events.
  "DOCUMENT_COMPLETED", // When the document is sealed and fully completed.
  "DOCUMENT_CREATED", // When the document is created.
  "DOCUMENT_CANCELLED", // When a privileged member cancels the document.
  "DOCUMENT_FIELDS_AUTO_INSERTED", // When a field is auto inserted during send due to a value known in advance, such as the email.
  "DOCUMENT_FIELD_INSERTED", // When a field is inserted (signed/approved/etc) by a recipient.
  "DOCUMENT_FIELD_UNINSERTED", // When a field is uninserted by a recipient.
  "DOCUMENT_GLOBAL_AUTH_ACCESS_UPDATED", // When the global access authentication is updated.
  "DOCUMENT_META_UPDATED", // When the document meta data is updated.
  "DOCUMENT_OPENED", // When the document is opened by a recipient.
  "DOCUMENT_VIEWED", // When the document is viewed by a recipient.
  "DOCUMENT_RECIPIENT_REJECTED", // When a recipient rejects the document.
  "DOCUMENT_RECIPIENT_COMPLETED", // When a recipient completes all their required tasks for the document.
  "DOCUMENT_RECIPIENT_EXPIRED", // When a recipient's signing window expires.
  "DOCUMENT_SENT", // When the document transitions from DRAFT to PENDING.
  "DOCUMENT_TITLE_UPDATED", // When the document title is updated.
  "DOCUMENT_DELEGATED_OWNER_CREATED", // When the document delegated owner is created.
  "DOCUMENT_SENDER_CHANGED", // When an open document moves to an admin because its sender left.

  // ACCESS AUTH 2FA events.
  "DOCUMENT_ACCESS_AUTH_2FA_REQUESTED", // When ACCESS AUTH 2FA is requested.
  "DOCUMENT_ACCESS_AUTH_2FA_VALIDATED", // When ACCESS AUTH 2FA is successfully validated.
  "DOCUMENT_ACCESS_AUTH_2FA_FAILED", // When ACCESS AUTH 2FA validation fails.

  // CSC / TSP signing events.
  "DOCUMENT_RECIPIENT_CSC_AUTHENTICATED", // Service-scope OAuth complete; CSC credential persisted.
  "DOCUMENT_RECIPIENT_CSC_AUTHENTICATION_FAILED", // Service-scope OAuth completed but TSP returned a blocking error (empty credential list / invalid cert / refused algorithm).
  "DOCUMENT_RECIPIENT_CSC_SIGN_REQUESTED", // Recipient clicked Sign; CSC session created with captured per-item hashes.
  "DOCUMENT_RECIPIENT_CSC_AUTHORIZED", // Credential-scope OAuth complete; SAD attached to the CSC session.
  "DOCUMENT_RECIPIENT_CSC_SIGNED", // TSP returned signatures and they were embedded into the recipient's PDF bytes.
]);

const ZDocumentAuditLogEmailTypeSchema = z.enum([
  "SIGNING_REQUEST",
  "CC",
  "DOCUMENT_COMPLETED",
  "REMINDER",
]);

const ZDocumentMetaDiffTypeSchema = z.enum(["DATE_FORMAT", "MESSAGE", "TIMEZONE"]);

const ZFieldDiffTypeSchema = z.enum(["DIMENSION", "POSITION"]);
const ZRecipientDiffTypeSchema = z.enum(["NAME", "ROLE", "EMAIL", "ACCESS_AUTH"]);

export const DOCUMENT_AUDIT_LOG_TYPE = ZDocumentAuditLogTypeSchema.enum;
export const DOCUMENT_EMAIL_TYPE = ZDocumentAuditLogEmailTypeSchema.enum;
export const DOCUMENT_META_DIFF_TYPE = ZDocumentMetaDiffTypeSchema.enum;
export const FIELD_DIFF_TYPE = ZFieldDiffTypeSchema.enum;
export const RECIPIENT_DIFF_TYPE = ZRecipientDiffTypeSchema.enum;

const ZFieldDiffDimensionSchema = z.object({
  type: z.literal(FIELD_DIFF_TYPE.DIMENSION),
  from: z.object({
    width: z.number(),
    height: z.number(),
  }),
  to: z.object({
    width: z.number(),
    height: z.number(),
  }),
});

const ZFieldDiffPositionSchema = z.object({
  type: z.literal(FIELD_DIFF_TYPE.POSITION),
  from: z.object({
    page: z.number(),
    positionX: z.number(),
    positionY: z.number(),
  }),
  to: z.object({
    page: z.number(),
    positionX: z.number(),
    positionY: z.number(),
  }),
});

const ZDocumentAuditLogDocumentMetaSchema = z.object({
  type: ZDocumentMetaDiffTypeSchema,
  from: z.string().nullable(),
  to: z.string().nullable(),
});

const ZDocumentAuditLogFieldDiffSchema = z.union([
  ZFieldDiffDimensionSchema,
  ZFieldDiffPositionSchema,
]);

const ZGenericFromToSchema = z.object({
  from: z.union([z.string(), z.array(z.string())]).nullable(),
  to: z.union([z.string(), z.array(z.string())]).nullable(),
});

const ZRecipientDiffAccessAuthSchema = ZGenericFromToSchema.extend({
  type: z.literal(RECIPIENT_DIFF_TYPE.ACCESS_AUTH),
});

const ZRecipientDiffNameSchema = ZGenericFromToSchema.extend({
  type: z.literal(RECIPIENT_DIFF_TYPE.NAME),
});

const ZRecipientDiffRoleSchema = ZGenericFromToSchema.extend({
  type: z.literal(RECIPIENT_DIFF_TYPE.ROLE),
});

const ZRecipientDiffEmailSchema = ZGenericFromToSchema.extend({
  type: z.literal(RECIPIENT_DIFF_TYPE.EMAIL),
});

const ZDocumentAuditLogRecipientDiffSchema = z.discriminatedUnion("type", [
  ZRecipientDiffAccessAuthSchema,
  ZRecipientDiffNameSchema,
  ZRecipientDiffRoleSchema,
  ZRecipientDiffEmailSchema,
]);

const ZBaseFieldEventDataSchema = z.object({
  fieldId: z.string(),
  fieldRecipientEmail: z.string(),
  fieldRecipientId: z.number(),
  fieldType: z.string(), // We specifically don't want to use enums to allow for more flexibility.
});

/** The SHA-256 of a file, in hex. Absent from events recorded before 25 December 2026. */
const ZFileHashSchema = z
  .string()
  .regex(/^[0-9a-f]{64}$/)
  .optional();

/** The signature disclosure the recipient agreed to. Absent from events recorded before 25 December 2026. */
const ZAgreedDisclosureSchema = z.enum(SIGNATURE_DISCLOSURE_VERSIONS).optional();

const ZBaseRecipientDataSchema = z.object({
  recipientEmail: z.string(),
  recipientName: z.string(),
  recipientId: z.number(),
  recipientRole: z.nativeEnum(RecipientRole),
});

/**
 * Event: Envelope item updated.
 */
const ZDocumentAuditLogEventEnvelopeItemUpdatedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.ENVELOPE_ITEM_UPDATED),
  data: z.object({
    envelopeItemId: z.string(),
    changes: z.array(
      z.object({
        field: z.string(),
        from: z.string(),
        to: z.string(),
      }),
    ),
  }),
});

/**
 * Event: Envelope item PDF replaced.
 */
const ZDocumentAuditLogEventEnvelopeItemPdfReplacedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.ENVELOPE_ITEM_PDF_REPLACED),
  data: z.object({
    envelopeItemId: z.string(),
    envelopeItemTitle: z.string(),
    /** The new upload. */
    sha256: ZFileHashSchema,
  }),
});

/**
 * Event: Email sent.
 */
const ZDocumentAuditLogEventEmailSentSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT),
  data: ZBaseRecipientDataSchema.extend({
    // The sender is told when their document is completed, without being a recipient of it.
    recipientRole: z.union([z.nativeEnum(RecipientRole), z.literal("OWNER")]),
    emailType: ZDocumentAuditLogEmailTypeSchema,
    isResending: z.boolean(),
  }),
});

/**
 * Event: Document completed.
 */
const ZDocumentAuditLogEventDocumentCompletedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_COMPLETED),
  data: z.object({
    transactionId: z.string(),
    /** The sealed PDF. */
    sha256: ZFileHashSchema,
  }),
});

/**
 * Event: Document created.
 */
const ZDocumentAuditLogEventDocumentCreatedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_CREATED),
  data: z.object({
    title: z.string(),
    /** The PDF as it was uploaded. */
    sha256: ZFileHashSchema,
  }),
});

/**
 * Event: Document cancelled.
 */
const ZDocumentAuditLogEventDocumentCancelledSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_CANCELLED),
  data: z.object({
    reason: z.string().optional(),
  }),
});

/**
 * Event: Document field inserted.
 */
const ZDocumentAuditLogEventDocumentFieldInsertedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED),
  data: ZBaseRecipientDataSchema.extend({
    fieldId: z.string(),

    field: z.object({
      type: z.nativeEnum(FieldType),
      data: z.string(),
    }),
  }),
});

/**
 * Event: Document field auto inserted.
 */
const ZDocumentAuditLogEventDocumentFieldsAutoInsertedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELDS_AUTO_INSERTED),
  data: z.object({
    fields: z.array(
      z.object({
        fieldId: z.string(),
        fieldType: z.nativeEnum(FieldType),
        recipientId: z.number(),
      }),
    ),
  }),
});

/**
 * Event: Document field uninserted.
 */
const ZDocumentAuditLogEventDocumentFieldUninsertedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_UNINSERTED),
  data: z.object({
    field: z.nativeEnum(FieldType),
    fieldId: z.string(),
  }),
});

/**
 * Event: Document global authentication access updated.
 */
const ZDocumentAuditLogEventDocumentGlobalAuthAccessUpdatedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_GLOBAL_AUTH_ACCESS_UPDATED),
  data: ZGenericFromToSchema,
});

/**
 * Event: Document meta updated.
 */
const ZDocumentAuditLogEventDocumentMetaUpdatedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_META_UPDATED),
  data: z.object({
    changes: z.array(ZDocumentAuditLogDocumentMetaSchema),
  }),
});

/**
 * Event: Document opened.
 */
const ZDocumentAuditLogEventDocumentOpenedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_OPENED),
  data: ZBaseRecipientDataSchema.extend({
    accessAuth: z.array(ZDocumentAccessAuthTypesSchema),
  }),
});

/**
 * Event: Document viewed.
 */
const ZDocumentAuditLogEventDocumentViewedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_VIEWED),
  data: ZBaseRecipientDataSchema.extend({
    accessAuth: z.array(ZDocumentAccessAuthTypesSchema),
  }),
});

/**
 * Event: Document recipient completed the document (the recipient has fully actioned and completed their required steps for the document).
 */
const ZDocumentAuditLogEventDocumentRecipientCompleteSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED),
  data: ZBaseRecipientDataSchema.extend({
    /**
     * How someone with an account proved it was them. Absent for a vendor, who signs by link.
     */
    confirmedWith: z
      .enum([IdentityConfirmationMethod.PASSWORD, IdentityConfirmationMethod.PASSKEY])
      .optional(),
    /** Set when that was signing in a few minutes before, not a confirmation of this document. */
    confirmedAtSignIn: z.literal(true).optional(),
    agreedDisclosure: ZAgreedDisclosureSchema,
  }),
});

/**
 * Event: Document recipient rejected the document.
 */
const ZDocumentAuditLogEventDocumentRecipientRejectedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_REJECTED),
  data: ZBaseRecipientDataSchema.extend({
    reason: z.string(),
  }),
});

const ZAccessAuth2FADataSchema = z.object({
  recipientEmail: z.string(),
  recipientName: z.string(),
  recipientId: z.number(),
  /** How the recipient got the token. Absent when they answered with something other than one. */
  method: z.enum(["email", "authenticator"]).optional(),
});

/**
 * Event: Document recipient requested a 2FA token.
 */
const ZDocumentAuditLogEventDocumentRecipientRequested2FAEmailSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_ACCESS_AUTH_2FA_REQUESTED),
  data: ZAccessAuth2FADataSchema,
});

/**
 * Event: Document recipient validated a 2FA token.
 */
const ZDocumentAuditLogEventDocumentRecipientValidated2FAEmailSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_ACCESS_AUTH_2FA_VALIDATED),
  data: ZAccessAuth2FADataSchema,
});

/**
 * Event: Document recipient failed to validate a 2FA token.
 */
const ZDocumentAuditLogEventDocumentRecipientFailed2FAEmailSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_ACCESS_AUTH_2FA_FAILED),
  data: ZAccessAuth2FADataSchema,
});

/**
 * Event: Document sent.
 */
const ZDocumentAuditLogEventDocumentSentSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENT),
  data: z.object({}),
});

/**
 * Event: Document title updated.
 */
const ZDocumentAuditLogEventDocumentTitleUpdatedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_TITLE_UPDATED),
  data: z.object({
    from: z.string(),
    to: z.string(),
  }),
});

/**
 * Event: Field created.
 */
const ZDocumentAuditLogEventFieldCreatedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.FIELD_CREATED),
  data: ZBaseFieldEventDataSchema,
});

/**
 * Event: Field deleted.
 */
const ZDocumentAuditLogEventFieldRemovedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.FIELD_DELETED),
  data: ZBaseFieldEventDataSchema,
});

/**
 * Event: Field updated.
 */
const ZDocumentAuditLogEventFieldUpdatedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.FIELD_UPDATED),
  data: ZBaseFieldEventDataSchema.extend({
    changes: z.array(ZDocumentAuditLogFieldDiffSchema),
  }),
});

/**
 * Event: Recipient added.
 */
const ZDocumentAuditLogEventRecipientAddedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_CREATED),
  data: ZBaseRecipientDataSchema.extend({
    accessAuth: z.array(ZDocumentAccessAuthTypesSchema),
  }),
});

/**
 * Event: Recipient updated.
 */
const ZDocumentAuditLogEventRecipientUpdatedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_UPDATED),
  data: ZBaseRecipientDataSchema.extend({
    changes: z.array(ZDocumentAuditLogRecipientDiffSchema),
  }),
});

/**
 * Event: Recipient deleted.
 */
const ZDocumentAuditLogEventRecipientRemovedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_DELETED),
  data: ZBaseRecipientDataSchema.extend({
    removedByAdmin: z.boolean().optional(),
    reason: z.string().optional(),
  }),
});

/**
 * Event: Recipient replaced. The recipient data is the person who took over.
 */
const ZDocumentAuditLogEventRecipientReplacedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_REPLACED),
  data: ZBaseRecipientDataSchema.extend({
    previousRecipientEmail: z.string(),
    previousRecipientName: z.string(),
  }),
});

/**
 * Event: Document sender changed.
 */
const ZDocumentAuditLogEventDocumentSenderChangedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENDER_CHANGED),
  data: z.object({
    previousSenderName: z.string(),
    previousSenderEmail: z.string(),
    senderName: z.string(),
    senderEmail: z.string(),
  }),
});

/**
 * Event: Document delegated owner created.
 */
const ZDocumentAuditLogEventDocumentDelegatedOwnerCreatedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_DELEGATED_OWNER_CREATED),
  data: z.object({
    delegatedOwnerName: z.string().nullable(),
    delegatedOwnerEmail: z.string(),
    teamName: z.string(),
  }),
});

/**
 * Event: Recipient's signing window expired.
 */
const ZDocumentAuditLogEventRecipientExpiredSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_EXPIRED),
  data: z.object({
    recipientEmail: z.string(),
    recipientName: z.string(),
    recipientId: z.number(),
  }),
});

/**
 * Event: Recipient completed CSC service-scope OAuth — credential discovered, certificate persisted.
 */
const ZDocumentAuditLogEventDocumentRecipientCscAuthenticatedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_CSC_AUTHENTICATED),
  data: ZBaseRecipientDataSchema.extend({
    providerId: z.string(),
    credentialId: z.string(),
    signatureAlgorithm: z.string(),
    digestAlgorithm: z.string(),
  }),
});

/**
 * Event: Recipient's CSC service-scope OAuth completed but the TSP returned a blocking error.
 */
const ZDocumentAuditLogEventDocumentRecipientCscAuthenticationFailedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_CSC_AUTHENTICATION_FAILED),
  data: ZBaseRecipientDataSchema.extend({
    providerId: z.string(),
    reason: z.string(),
  }),
});

/**
 * Event: Recipient initiated TSP signing — CSC session created with per-item hashes.
 */
const ZDocumentAuditLogEventDocumentRecipientCscSignRequestedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_CSC_SIGN_REQUESTED),
  data: ZBaseRecipientDataSchema.extend({
    providerId: z.string(),
    credentialId: z.string(),
    sessionId: z.string(),
    numSignatures: z.number(),
    agreedDisclosure: ZAgreedDisclosureSchema,
  }),
});

/**
 * Event: Recipient completed CSC credential-scope OAuth — SAD attached to session.
 */
const ZDocumentAuditLogEventDocumentRecipientCscAuthorizedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_CSC_AUTHORIZED),
  data: ZBaseRecipientDataSchema.extend({
    providerId: z.string(),
    credentialId: z.string(),
    sessionId: z.string(),
    sadExpiresAt: z.coerce.date(),
  }),
});

/**
 * Event: TSP returned signatures and they were embedded into the recipient's PDF bytes.
 */
const ZDocumentAuditLogEventDocumentRecipientCscSignedSchema = z.object({
  type: z.literal(DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_CSC_SIGNED),
  data: ZBaseRecipientDataSchema.extend({
    providerId: z.string(),
    credentialId: z.string(),
    sessionId: z.string(),
    numItemsSigned: z.number(),
    signatureAlgorithm: z.string(),
    digestAlgorithm: z.string(),
  }),
});

const ZDocumentAuditLogBaseSchema = z.object({
  id: z.string(),
  createdAt: z.date(),
  envelopeId: z.string(),
  name: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  userId: z.number().optional().nullable(),
  userAgent: z.string().optional().nullable(),
  ipAddress: z.string().optional().nullable(),
});

export const ZDocumentAuditLogSchema = ZDocumentAuditLogBaseSchema.and(
  z.union([
    ZDocumentAuditLogEventEnvelopeItemUpdatedSchema,
    ZDocumentAuditLogEventEnvelopeItemPdfReplacedSchema,
    ZDocumentAuditLogEventEmailSentSchema,
    ZDocumentAuditLogEventDocumentCompletedSchema,
    ZDocumentAuditLogEventDocumentCreatedSchema,
    ZDocumentAuditLogEventDocumentCancelledSchema,
    ZDocumentAuditLogEventDocumentDelegatedOwnerCreatedSchema,
    ZDocumentAuditLogEventDocumentSenderChangedSchema,
    ZDocumentAuditLogEventDocumentFieldsAutoInsertedSchema,
    ZDocumentAuditLogEventDocumentFieldInsertedSchema,
    ZDocumentAuditLogEventDocumentFieldUninsertedSchema,
    ZDocumentAuditLogEventDocumentGlobalAuthAccessUpdatedSchema,
    ZDocumentAuditLogEventDocumentMetaUpdatedSchema,
    ZDocumentAuditLogEventDocumentOpenedSchema,
    ZDocumentAuditLogEventDocumentViewedSchema,
    ZDocumentAuditLogEventDocumentRecipientCompleteSchema,
    ZDocumentAuditLogEventDocumentRecipientRejectedSchema,
    ZDocumentAuditLogEventDocumentRecipientRequested2FAEmailSchema,
    ZDocumentAuditLogEventDocumentRecipientValidated2FAEmailSchema,
    ZDocumentAuditLogEventDocumentRecipientFailed2FAEmailSchema,
    ZDocumentAuditLogEventDocumentSentSchema,
    ZDocumentAuditLogEventDocumentTitleUpdatedSchema,
    ZDocumentAuditLogEventFieldCreatedSchema,
    ZDocumentAuditLogEventFieldRemovedSchema,
    ZDocumentAuditLogEventFieldUpdatedSchema,
    ZDocumentAuditLogEventRecipientAddedSchema,
    ZDocumentAuditLogEventRecipientUpdatedSchema,
    ZDocumentAuditLogEventRecipientRemovedSchema,
    ZDocumentAuditLogEventRecipientReplacedSchema,
    ZDocumentAuditLogEventRecipientExpiredSchema,
    ZDocumentAuditLogEventDocumentRecipientCscAuthenticatedSchema,
    ZDocumentAuditLogEventDocumentRecipientCscAuthenticationFailedSchema,
    ZDocumentAuditLogEventDocumentRecipientCscSignRequestedSchema,
    ZDocumentAuditLogEventDocumentRecipientCscAuthorizedSchema,
    ZDocumentAuditLogEventDocumentRecipientCscSignedSchema,
  ]),
);

export type TDocumentAuditLog = z.infer<typeof ZDocumentAuditLogSchema>;

export type TDocumentAuditLogFieldDiffSchema = z.infer<typeof ZDocumentAuditLogFieldDiffSchema>;

export type TDocumentAuditLogDocumentMetaDiffSchema = z.infer<
  typeof ZDocumentAuditLogDocumentMetaSchema
>;

export type TDocumentAuditLogRecipientDiffSchema = z.infer<
  typeof ZDocumentAuditLogRecipientDiffSchema
>;

export type TDocumentAuditLogBaseSchema = z.infer<typeof ZDocumentAuditLogBaseSchema>;
