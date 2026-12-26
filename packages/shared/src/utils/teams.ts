import { DEFAULT_DOCUMENT_DATE_FORMAT } from "../constants/date-formats.ts";
import { DEFAULT_DOCUMENT_TIME_ZONE } from "../constants/time-zones.ts";
import type { TeamGlobalSettings } from "../records/rows.ts";

export const generateDefaultTeamSettings = (): Omit<TeamGlobalSettings, "id"> => {
  return {
    mcstNumber: null,

    documentTimezone: DEFAULT_DOCUMENT_TIME_ZONE,
    documentDateFormat: DEFAULT_DOCUMENT_DATE_FORMAT,
    delegateDocumentOwnership: false,

    includeSenderDetails: true,
    includeSigningCertificate: true,

    defaultRecipients: null,
    issueOwnerId: null,
  };
};
