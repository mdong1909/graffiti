import { DocumentVisibility, TeamMemberRole } from "@graffiti/db/enums";
import type { Team, TeamGlobalSettings } from "@graffiti/db/types";

import { getAppUrl } from "../constants/app";
import { DEFAULT_DOCUMENT_DATE_FORMAT } from "../constants/date-formats";
import { DEFAULT_ENVELOPE_EXPIRATION_PERIOD } from "../constants/envelope-expiration";
import { DEFAULT_ENVELOPE_REMINDER_SETTINGS } from "../constants/envelope-reminder";
import {
  TEAM_DOCUMENT_VISIBILITY_MAP,
  TEAM_MEMBER_ROLE_HIERARCHY,
  TEAM_MEMBER_ROLE_PERMISSIONS_MAP,
} from "../constants/teams";
import type { TEAM_MEMBER_ROLE_MAP } from "../constants/teams-translations";
import { DEFAULT_DOCUMENT_EMAIL_SETTINGS } from "../types/document-email";

/**
 * Workaround for E2E tests to not import `msg`.
 */
export enum DocumentSignatureType {
  DRAW = "draw",
  TYPE = "type",
  UPLOAD = "upload",
}

export const formatTeamUrl = (teamUrl: string, baseUrl?: string) => {
  const formattedBaseUrl = (baseUrl ?? getAppUrl()).replace(/https?:\/\//, "");

  return `${formattedBaseUrl}/t/${teamUrl}`;
};

export const formatDocumentsPath = (teamUrl: string) => {
  return `/t/${teamUrl}/documents`;
};

export const formatTemplatesPath = (teamUrl: string) => {
  return `/t/${teamUrl}/templates`;
};

/**
 * Determines whether a team member can execute a given action.
 *
 * @param action The action the user is trying to execute.
 * @param role The current role of the user.
 * @returns Whether the user can execute the action.
 */
export const canExecuteTeamAction = (
  action: keyof typeof TEAM_MEMBER_ROLE_PERMISSIONS_MAP,
  role: keyof typeof TEAM_MEMBER_ROLE_MAP,
) => {
  return TEAM_MEMBER_ROLE_PERMISSIONS_MAP[action].some((i) => i === role);
};

/**
 * Determines whether a team role can access the visibility of a document.
 *
 * @param action The action the user is trying to execute.
 * @param role The current role of the user.
 * @returns Whether the user can execute the action.
 */
export const canAccessTeamDocument = (role: TeamMemberRole, visibility: DocumentVisibility) => {
  return TEAM_DOCUMENT_VISIBILITY_MAP[role].some((i) => i === visibility);
};

/**
 * Compares the provided `currentUserRole` with the provided `roleToCheck` to determine
 * whether the `currentUserRole` has permission to modify the `roleToCheck`.
 *
 * @param currentUserRole Role of the current user
 * @param roleToCheck Role of another user to see if the current user can modify
 * @returns True if the current user can modify the other user, false otherwise
 */
export const isTeamRoleWithinUserHierarchy = (
  currentUserRole: keyof typeof TEAM_MEMBER_ROLE_MAP,
  roleToCheck: keyof typeof TEAM_MEMBER_ROLE_MAP,
) => {
  return TEAM_MEMBER_ROLE_HIERARCHY[currentUserRole].some((i) => i === roleToCheck);
};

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

export const isPersonalLayout = (teams: Array<Pick<Team, "type">>) => {
  return teams.length === 1 && teams[0].type === "PERSONAL";
};

export const generateDefaultTeamSettings = (): Omit<TeamGlobalSettings, "id"> => {
  return {
    documentVisibility: DocumentVisibility.EVERYONE,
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

    brandingEnabled: false,
    brandingLogo: "",
    brandingUrl: "",
    brandingCompanyDetails: "",
    brandingColors: null,
    brandingCss: "",

    emailReplyTo: null,
    emailDocumentSettings: DEFAULT_DOCUMENT_EMAIL_SETTINGS,

    defaultRecipients: null,

    envelopeExpirationPeriod: DEFAULT_ENVELOPE_EXPIRATION_PERIOD,

    reminderSettings: DEFAULT_ENVELOPE_REMINDER_SETTINGS,

    aiFeaturesEnabled: false,
  };
};

export const isMemberManagerOrAbove = (role: TeamMemberRole) => {
  return role === TeamMemberRole.ADMIN || role === TeamMemberRole.MANAGER;
};
