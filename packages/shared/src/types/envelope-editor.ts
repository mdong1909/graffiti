import { z } from "zod";

import { DocumentStatus } from "../records/enums.ts";
import { DocumentMetaSchema } from "../records/rows.ts";
import { EnvelopeAttachmentSchema } from "../records/rows.ts";
import { EnvelopeItemSchema } from "../records/rows.ts";
import { EnvelopeSchema } from "../records/rows.ts";
import { TeamSchema } from "../records/rows.ts";
import { ZEnvelopeContentSchema } from "./envelope-content.ts";
import { ZFieldSchema } from "./field.ts";
import { ZRecipientLiteSchema } from "./recipient.ts";

const ZEnvelopeEditorSettingsSchema = z.object({
  /**
   * Generic editor related configurations.
   */
  general: z.object({
    allowConfigureEnvelopeTitle: z.boolean(),
    allowUploadAndRecipientStep: z.boolean(),
    allowAddFieldsStep: z.boolean(),
    allowPreviewStep: z.boolean(),
    minimizeLeftSidebar: z.boolean(),
  }),

  /**
   * Envelope meta/settings related configuration
   *
   * If null, the settings will not be available to be seen/updated.
   */
  settings: z
    .object({
      allowConfigureSignatureTypes: z.boolean(),
      allowConfigureDateFormat: z.boolean(),
      allowConfigureTimezone: z.boolean(),
      allowConfigureRedirectUrl: z.boolean(),
      allowConfigureDistribution: z.boolean(),
      allowConfigureExpirationPeriod: z.boolean(),
      allowConfigureReminders: z.boolean(),
      allowConfigureEmailReplyTo: z.boolean(),
      allowConfigureDocumentRejection: z.boolean(),
    })
    .nullable(),

  /**
   * Action related configurations.
   */
  actions: z.object({
    allowContents: z.boolean(),
    allowAttachments: z.boolean(),
    allowDistributing: z.boolean(),
    allowDuplication: z.boolean(),
    allowDownloadPDF: z.boolean(),
    allowDeletion: z.boolean(),
  }),

  /**
   * Envelope items related configurations.
   *
   * If null, no adjustments to envelope items will be allowed.
   */
  envelopeItems: z
    .object({
      allowConfigureTitle: z.boolean(),
      allowConfigureOrder: z.boolean(),
      allowUpload: z.boolean(),
      allowDelete: z.boolean(),
      allowReplace: z.boolean(),
    })
    .nullable(),

  /**
   * Recipient related configurations.
   *
   * If null, recipients will not be configurable at all.
   */
  recipients: z
    .object({
      allowAIDetection: z.boolean(),
      allowConfigureSigningOrder: z.boolean(),
      allowConfigureDictateNextSigner: z.boolean(),
      allowApproverRole: z.boolean(),
      allowViewerRole: z.boolean(),
      allowCCerRole: z.boolean(),
      allowAssistantRole: z.boolean(),
    })
    .nullable(),

  /**
   * Fields related configurations.
   */
  fields: z.object({
    allowAIDetection: z.boolean(),
  }),
});

type TEnvelopeEditorSettings = z.infer<typeof ZEnvelopeEditorSettingsSchema>;

/**
 * The default editor configuration for normal flows.
 */
export const DEFAULT_EDITOR_CONFIG: EnvelopeEditorConfig = {
  general: {
    allowConfigureEnvelopeTitle: true,
    allowUploadAndRecipientStep: true,
    allowAddFieldsStep: true,
    allowPreviewStep: true,
    minimizeLeftSidebar: false,
  },
  settings: {
    allowConfigureSignatureTypes: true,
    allowConfigureDateFormat: true,
    allowConfigureTimezone: true,
    allowConfigureRedirectUrl: true,
    allowConfigureDistribution: true,
    allowConfigureExpirationPeriod: true,
    allowConfigureReminders: true,
    allowConfigureEmailReplyTo: true,
    allowConfigureDocumentRejection: true,
  },
  actions: {
    allowContents: true,
    allowAttachments: true,
    allowDistributing: true,
    allowDuplication: true,
    allowDownloadPDF: true,
    allowDeletion: true,
  },
  envelopeItems: {
    allowConfigureTitle: true,
    allowConfigureOrder: true,
    allowUpload: true,
    allowDelete: true,
    allowReplace: true,
  },
  recipients: {
    allowAIDetection: true,
    allowConfigureSigningOrder: true,
    allowConfigureDictateNextSigner: true,

    allowApproverRole: true,
    allowViewerRole: true,
    allowCCerRole: true,
    allowAssistantRole: true,
  },
  fields: {
    allowAIDetection: true,
  },
};

/**
 * Once a document is sent the editor only previews it. The reminder schedule is the one setting that can still change,
 * while it is out for signing.
 */
export const getEditorConfigForStatus = (
  config: EnvelopeEditorConfig,
  status: DocumentStatus,
): EnvelopeEditorConfig => {
  if (status === DocumentStatus.DRAFT) {
    return config;
  }

  return {
    ...config,
    general: {
      ...config.general,
      allowConfigureEnvelopeTitle: false,
      allowUploadAndRecipientStep: false,
      allowAddFieldsStep: false,
    },
    settings: status === DocumentStatus.PENDING ? config.settings : null,
    actions: {
      ...config.actions,
      allowContents: false,
      allowDeletion: false,
    },
    envelopeItems: null,
    recipients: null,
  };
};

/**
 * A subset of the full envelope response schema used for the envelope editor.
 *
 * Internal usage only.
 */
export const ZEditorEnvelopeSchema = EnvelopeSchema.pick({
  type: true,
  status: true,
  source: true,
  templateType: true,
  id: true,
  externalId: true,
  completedAt: true,
  deletedAt: true,
  title: true,
  authOptions: true,
  publicTitle: true,
  publicDescription: true,
  userId: true,
  teamId: true,
  folderId: true,
}).extend({
  documentMeta: DocumentMetaSchema.pick({
    signingOrder: true,
    distributionMethod: true,
    id: true,
    subject: true,
    message: true,
    timezone: true,
    dateFormat: true,
    redirectUrl: true,
    typedSignatureEnabled: true,
    uploadSignatureEnabled: true,
    drawSignatureEnabled: true,
    allowDictateNextSigner: true,
    allowDocumentRejection: true,
    language: true,
    emailSettings: true,
    emailReplyTo: true,
    envelopeExpirationPeriod: true,
    reminderSettings: true,
  }),
  recipients: ZRecipientLiteSchema.array(),
  fields: ZFieldSchema.array(),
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
  }),
  user: z.object({
    id: z.number(),
    name: z.string(),
    email: z.string(),
  }),
  attachments: EnvelopeAttachmentSchema.pick({
    id: true,
    type: true,
    label: true,
    data: true,
  }).array(),
});

export type TEditorEnvelope = z.infer<typeof ZEditorEnvelopeSchema>;

export type EnvelopeEditorConfig = TEnvelopeEditorSettings;
