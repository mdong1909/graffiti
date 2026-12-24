import { DEFAULT_DOCUMENT_DATE_FORMAT } from "../constants/date-formats.ts";
import type { TeamGlobalSettings } from "../records/rows.ts";

export const generateDefaultTeamSettings = (): Omit<TeamGlobalSettings, "id"> => {
  return {
    documentLanguage: "en",
    // Null means the signer's local timezone.
    documentTimezone: null,
    documentDateFormat: DEFAULT_DOCUMENT_DATE_FORMAT,
    delegateDocumentOwnership: false,

    includeSenderDetails: true,
    includeSigningCertificate: true,
    includeAuditLog: false,

    defaultRecipients: null,
  };
};
