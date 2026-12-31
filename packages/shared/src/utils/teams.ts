import { DEFAULT_DOCUMENT_DATE_FORMAT } from "../constants/date-formats.ts";
import { DEFAULT_DOCUMENT_TIME_ZONE } from "../constants/time-zones.ts";
import type { EstateGlobalSettings } from "../records/rows.ts";

export const generateDefaultTeamSettings = (): Omit<EstateGlobalSettings, "id"> => {
  return {
    mcstNumber: null,

    documentTimezone: DEFAULT_DOCUMENT_TIME_ZONE,
    documentDateFormat: DEFAULT_DOCUMENT_DATE_FORMAT,
    delegateDocumentOwnership: false,

    includeSenderDetails: true,
    includeSigningCertificate: true,

    defaultRecipients: null,
    issueOwnerId: null,
    filesEmail: null,
    fileEmailSenderIds: [],
    aiAccessSince: null,
    aiAccessById: null,
  };
};
