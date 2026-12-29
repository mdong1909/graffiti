import { z } from "zod";

import { ZDefaultRecipientsSchema } from "../types/default-recipients.ts";
import { ZDocumentAuthOptionsSchema, ZRecipientAuthOptionsSchema } from "../types/document-auth.ts";
import { ZDocumentFormValuesSchema } from "../types/document-form-values.ts";
import { ZFieldMetaNotOptionalSchema } from "../types/field-meta.ts";
import { ZSignatureLevelSchema } from "../types/signature-level.ts";
import {
  DocumentDistributionMethod,
  DocumentSigningOrder,
  DocumentStatus,
  FieldType,
  ReadStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
  EstateMemberRole,
} from "./enums.ts";

/**
 * The rows packages and browser code read, written out because the tables live in the app
 * (`apps/graffiti/db/schema`) and a package can't import those. `apps/graffiti/db/rows.check.ts`
 * fails the typecheck when one stops matching its table.
 */
const zPostgresInteger = () => z.int().gte(-2_147_483_648).lte(2_147_483_647);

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
  whatsappNumber: z.string().nullable(),
});

export const EstateSchema = z.object({
  id: zPostgresInteger(),
  name: z.string(),
  url: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
  avatarImageId: z.string().nullable(),
  ownerUserId: zPostgresInteger(),
  estateGlobalSettingsId: z.string(),
});

export const EstateMemberSchema = z.object({
  id: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
  role: z.nativeEnum(EstateMemberRole),
  isAdmin: z.boolean(),
  /** Who a contractor works for. Null for the estate's own people. */
  vendorId: z.string().nullable(),
  userId: zPostgresInteger(),
  estateId: zPostgresInteger(),
  endedAt: z.date().nullable(),
});

export const EstateEmailSchema = z.object({
  estateId: zPostgresInteger(),
  createdAt: z.date(),
  name: z.string(),
  email: z.string(),
});

const EstateGlobalSettingsSchema = z.object({
  id: z.string(),
  mcstNumber: z.string().nullable(),
  includeSenderDetails: z.boolean(),
  includeSigningCertificate: z.boolean(),
  documentTimezone: z.string().nullable(),
  documentDateFormat: z.string(),
  delegateDocumentOwnership: z.boolean(),
  defaultRecipients: ZDefaultRecipientsSchema.nullable(),
  issueOwnerId: zPostgresInteger().nullable(),
  fileEmailSenderIds: z.array(zPostgresInteger()),
});

export const EnvelopeSchema = z.object({
  id: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
  completedAt: z.date().nullable(),
  deletedAt: z.date().nullable(),
  title: z.string(),
  status: z.nativeEnum(DocumentStatus),
  qrToken: z.string().nullable(),
  signatureLevel: ZSignatureLevelSchema,
  authOptions: ZDocumentAuthOptionsSchema.nullable(),
  formValues: ZDocumentFormValuesSchema.nullable(),
  userId: zPostgresInteger(),
  estateId: zPostgresInteger(),
  documentMetaId: z.string(),
});

export const EnvelopeItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  documentDataId: z.string(),
  envelopeId: z.string(),
  fileId: z.string(),
});

export const DocumentMetaSchema = z.object({
  id: z.string(),
  message: z.string().nullable(),
  timezone: z.string().nullable(),
  dateFormat: z.string().nullable(),
  signingOrder: z.nativeEnum(DocumentSigningOrder),
  distributionMethod: z.nativeEnum(DocumentDistributionMethod),
});

export const RecipientSchema = z.object({
  id: zPostgresInteger(),
  envelopeId: z.string(),
  userId: zPostgresInteger().nullable(),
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
export type Estate = z.infer<typeof EstateSchema>;
export type EstateMember = z.infer<typeof EstateMemberSchema>;
export type EstateEmail = z.infer<typeof EstateEmailSchema>;
export type EstateGlobalSettings = z.infer<typeof EstateGlobalSettingsSchema>;
type ParsedEnvelope = z.infer<typeof EnvelopeSchema>;

// The column is plain text, so a row's level is a string until the schema has parsed it.
export type Envelope = {
  [Key in keyof ParsedEnvelope]: Key extends "signatureLevel" ? string : ParsedEnvelope[Key];
};
export type EnvelopeItem = z.infer<typeof EnvelopeItemSchema>;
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
