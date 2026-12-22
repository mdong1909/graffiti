import { DEFAULT_DOCUMENT_DATE_FORMAT } from "../constants/date-formats.ts";
import { DEFAULT_ENVELOPE_EXPIRATION_PERIOD } from "../constants/envelope-expiration.ts";
import { DEFAULT_ENVELOPE_REMINDER_SETTINGS } from "../constants/envelope-reminder.ts";
import type { TeamGlobalSettings } from "../records/rows.ts";
import { DEFAULT_DOCUMENT_EMAIL_SETTINGS } from "../types/document-email.ts";

/**
 * Workaround for E2E tests to not import `msg`.
 */
export enum DocumentSignatureType {
  DRAW = "draw",
  TYPE = "type",
  UPLOAD = "upload",
}

export const extractTeamSignatureSettings = (
  settings?: {
    typedSignatureEnabled: boolean | null;
    drawSignatureEnabled: boolean | null;
    uploadSignatureEnabled: boolean | null;
  } | null,
) => {
  if (!settings) {
    return [DocumentSignatureType.TYPE, DocumentSignatureType.UPLOAD, DocumentSignatureType.DRAW];
  }

  const signatureTypes: Array<DocumentSignatureType> = [];

  if (settings.typedSignatureEnabled) {
    signatureTypes.push(DocumentSignatureType.TYPE);
  }

  if (settings.drawSignatureEnabled) {
    signatureTypes.push(DocumentSignatureType.DRAW);
  }

  if (settings.uploadSignatureEnabled) {
    signatureTypes.push(DocumentSignatureType.UPLOAD);
  }

  return signatureTypes;
};

export const generateDefaultTeamSettings = (): Omit<TeamGlobalSettings, "id"> => {
  return {
    documentLanguage: "en",
    // Null means the signer's local timezone.
    documentTimezone: null,
    documentDateFormat: DEFAULT_DOCUMENT_DATE_FORMAT,
    delegateDocumentOwnership: false,
    allowDocumentRejection: true,

    includeSenderDetails: true,
    includeSigningCertificate: true,
    includeAuditLog: false,

    typedSignatureEnabled: true,
    uploadSignatureEnabled: true,
    drawSignatureEnabled: true,

    emailReplyTo: null,
    emailDocumentSettings: DEFAULT_DOCUMENT_EMAIL_SETTINGS,

    defaultRecipients: null,

    envelopeExpirationPeriod: DEFAULT_ENVELOPE_EXPIRATION_PERIOD,

    reminderSettings: DEFAULT_ENVELOPE_REMINDER_SETTINGS,

    aiFeaturesEnabled: false,
  };
};
