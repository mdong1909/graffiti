import { z } from "zod";

import { ZEnvelopeExpirationPeriod } from "../constants/envelope-expiration.ts";
import { ZEnvelopeReminderSettings } from "../constants/envelope-reminder.ts";
import { ZDefaultRecipientsSchema } from "../types/default-recipients.ts";
import { ZDocumentAuthOptionsSchema, ZRecipientAuthOptionsSchema } from "../types/document-auth.ts";
import { ZDocumentEmailSettingsSchema } from "../types/document-email.ts";
import { ZDocumentFormValuesSchema } from "../types/document-form-values.ts";
import { ZEnvelopeAttachmentTypeSchema } from "../types/envelope-attachment.ts";
import { ZEnvelopeContentMetaSchema } from "../types/envelope-content-meta.ts";
import { ZFieldMetaNotOptionalSchema } from "../types/field-meta.ts";
import { ZSignatureLevelSchema } from "../types/signature-level.ts";
import {
  DocumentDistributionMethod,
  DocumentSigningOrder,
  DocumentSource,
  DocumentStatus,
  DocumentVisibility,
  EnvelopeType,
  FieldType,
  ReadStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
  TeamMemberRole,
  TeamType,
  TemplateType,
} from "./enums.ts";

/**
 * The rows packages and browser code read, written out because the tables live in the app
 * (`apps/graffiti/db/schema`) and a package can't import those. `apps/graffiti/db/rows.check.ts`
 * fails the typecheck when one stops matching its table.
 */
const zPostgresInteger = () => z.int().gte(-2_147_483_648).lte(2_147_483_647);

export const TeamMemberRoleSchema = z.nativeEnum(TeamMemberRole);

export const UserSchema = z.object({
  id: zPostgresInteger(),
  name: z.string(),
  email: z.string(),
  emailVerified: z.boolean(),
  image: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
  role: z.string().nullable(),
  banned: z.boolean().nullable(),
  banReason: z.string().nullable(),
  banExpires: z.date().nullable(),
  twoFactorEnabled: z.boolean().nullable(),
  signature: z.string().nullable(),
  avatarImageId: z.string().nullable(),
  lastSignedIn: z.date().nullable(),
  source: z.string().nullable(),
});

export const TeamSchema = z.object({
  id: zPostgresInteger(),
  type: z.nativeEnum(TeamType),
  name: z.string(),
  url: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
  avatarImageId: z.string().nullable(),
  ownerUserId: zPostgresInteger(),
  teamGlobalSettingsId: z.string(),
  teamAuthenticationPortalId: z.string(),
});

export const TeamMemberSchema = z.object({
  id: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
  role: z.nativeEnum(TeamMemberRole),
  userId: zPostgresInteger(),
  teamId: zPostgresInteger(),
});

export const TeamEmailSchema = z.object({
  teamId: zPostgresInteger(),
  createdAt: z.date(),
  name: z.string(),
  email: z.string(),
});

const TeamGlobalSettingsSchema = z.object({
  id: z.string(),
  documentVisibility: z.nativeEnum(DocumentVisibility),
  documentLanguage: z.string(),
  includeSenderDetails: z.boolean(),
  includeSigningCertificate: z.boolean(),
  includeAuditLog: z.boolean(),
  documentTimezone: z.string().nullable(),
  documentDateFormat: z.string(),
  delegateDocumentOwnership: z.boolean(),
  allowDocumentRejection: z.boolean(),
  typedSignatureEnabled: z.boolean(),
  uploadSignatureEnabled: z.boolean(),
  drawSignatureEnabled: z.boolean(),
  defaultRecipients: ZDefaultRecipientsSchema.nullable(),
  emailReplyTo: z.string().nullable(),
  emailDocumentSettings: ZDocumentEmailSettingsSchema,
  envelopeExpirationPeriod: ZEnvelopeExpirationPeriod.nullable(),
  reminderSettings: ZEnvelopeReminderSettings.nullable(),
  aiFeaturesEnabled: z.boolean(),
});

export const EnvelopeSchema = z.object({
  id: z.string(),
  externalId: z.string().nullable(),
  type: z.nativeEnum(EnvelopeType),
  createdAt: z.date(),
  updatedAt: z.date(),
  completedAt: z.date().nullable(),
  deletedAt: z.date().nullable(),
  title: z.string(),
  status: z.nativeEnum(DocumentStatus),
  source: z.nativeEnum(DocumentSource),
  qrToken: z.string().nullable(),
  signatureLevel: ZSignatureLevelSchema,
  authOptions: ZDocumentAuthOptionsSchema.nullable(),
  formValues: ZDocumentFormValuesSchema.nullable(),
  visibility: z.nativeEnum(DocumentVisibility),
  templateType: z.nativeEnum(TemplateType),
  publicTitle: z.string(),
  publicDescription: z.string(),
  userId: zPostgresInteger(),
  teamId: zPostgresInteger(),
  folderId: z.string().nullable(),
  documentMetaId: z.string(),
});

export const EnvelopeItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  order: zPostgresInteger(),
  documentDataId: z.string(),
  envelopeId: z.string(),
});

export const EnvelopeAttachmentSchema = z.object({
  id: z.string(),
  type: ZEnvelopeAttachmentTypeSchema,
  label: z.string(),
  data: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
  envelopeId: z.string(),
});

export const EnvelopeContentSchema = z.object({
  id: z.string(),
  envelopeId: z.string(),
  envelopeItemId: z.string(),
  contentMeta: ZEnvelopeContentMetaSchema,
  dataContentId: z.string().nullable(),
});

export const DocumentMetaSchema = z.object({
  id: z.string(),
  subject: z.string().nullable(),
  message: z.string().nullable(),
  timezone: z.string().nullable(),
  dateFormat: z.string().nullable(),
  redirectUrl: z.string().nullable(),
  signingOrder: z.nativeEnum(DocumentSigningOrder),
  allowDictateNextSigner: z.boolean(),
  typedSignatureEnabled: z.boolean(),
  uploadSignatureEnabled: z.boolean(),
  drawSignatureEnabled: z.boolean(),
  language: z.string(),
  distributionMethod: z.nativeEnum(DocumentDistributionMethod),
  emailSettings: ZDocumentEmailSettingsSchema.nullable(),
  emailReplyTo: z.string().nullable(),
  envelopeExpirationPeriod: ZEnvelopeExpirationPeriod.nullable(),
  reminderSettings: ZEnvelopeReminderSettings.nullable(),
  allowDocumentRejection: z.boolean(),
});

export const RecipientSchema = z.object({
  id: zPostgresInteger(),
  envelopeId: z.string(),
  email: z.string().max(255),
  name: z.string().max(255),
  token: z.string(),
  documentDeletedAt: z.date().nullable(),
  expiresAt: z.date().nullable(),
  expirationNotifiedAt: z.date().nullable(),
  sentAt: z.date().nullable(),
  signedAt: z.date().nullable(),
  lastReminderSentAt: z.date().nullable(),
  nextReminderAt: z.date().nullable(),
  reminderCount: zPostgresInteger(),
  authOptions: ZRecipientAuthOptionsSchema.nullable(),
  signingOrder: zPostgresInteger().nullable(),
  rejectionReason: z.string().nullable(),
  role: z.nativeEnum(RecipientRole),
  readStatus: z.nativeEnum(ReadStatus),
  signingStatus: z.nativeEnum(SigningStatus),
  sendStatus: z.nativeEnum(SendStatus),
});

export const FieldSchema = z.object({
  id: z.string(),
  externalId: z.string().max(255).nullable(),
  groupId: z.string().max(255).nullable(),
  envelopeId: z.string(),
  envelopeItemId: z.string(),
  recipientId: zPostgresInteger(),
  type: z.nativeEnum(FieldType),
  page: zPostgresInteger(),
  positionX: z.string(),
  positionY: z.string(),
  width: z.string(),
  height: z.string(),
  customText: z.string(),
  inserted: z.boolean(),
  fieldMeta: ZFieldMetaNotOptionalSchema.nullable(),
});

export const SignatureSchema = z.object({
  id: zPostgresInteger(),
  created: z.date(),
  recipientId: zPostgresInteger(),
  fieldId: z.string(),
  signatureImageAsBase64: z.string().nullable(),
  typedSignature: z.string().nullable(),
});

export type User = z.infer<typeof UserSchema>;
export type Team = z.infer<typeof TeamSchema>;
export type TeamMember = z.infer<typeof TeamMemberSchema>;
export type TeamEmail = z.infer<typeof TeamEmailSchema>;
export type TeamGlobalSettings = z.infer<typeof TeamGlobalSettingsSchema>;
type ParsedEnvelope = z.infer<typeof EnvelopeSchema>;

// The column is plain text, so a row's level is a string until the schema has parsed it.
export type Envelope = {
  [Key in keyof ParsedEnvelope]: Key extends "signatureLevel" ? string : ParsedEnvelope[Key];
};
export type EnvelopeItem = z.infer<typeof EnvelopeItemSchema>;
export type EnvelopeAttachment = z.infer<typeof EnvelopeAttachmentSchema>;
export type EnvelopeContent = z.infer<typeof EnvelopeContentSchema>;
export type DocumentMeta = z.infer<typeof DocumentMetaSchema>;
export type Recipient = z.infer<typeof RecipientSchema>;
export type Field = z.infer<typeof FieldSchema>;
export type Signature = z.infer<typeof SignatureSchema>;

export type DocumentAuditLog = {
  id: string;
  envelopeId: string | null;
  createdAt: Date;
  type: string;
  data: unknown;
  name: string | null;
  email: string | null;
  userId: number | null;
  userAgent: string | null;
  ipAddress: string | null;
};

export type EnvelopeWithRecipients = Envelope & {
  recipients: Array<Recipient>;
};
