import { DEFAULT_DOCUMENT_DATE_FORMAT } from "@graffiti/shared/constants/date-formats.ts";
import {
  DOCUMENT_SIGNATURE_TYPES,
  DocumentSignatureType,
} from "@graffiti/shared/constants/document.ts";
import {
  DEFAULT_ENVELOPE_EXPIRATION_PERIOD,
  ZEnvelopeExpirationPeriod,
} from "@graffiti/shared/constants/envelope-expiration.ts";
import {
  DEFAULT_ENVELOPE_REMINDER_SETTINGS,
  ZEnvelopeReminderSettings,
} from "@graffiti/shared/constants/envelope-reminder.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { ZDefaultRecipientsSchema } from "@graffiti/shared/types/default-recipients.ts";
import {
  DEFAULT_DOCUMENT_EMAIL_SETTINGS,
  ZDocumentEmailSettingsSchema,
} from "@graffiti/shared/types/document-email.ts";
import { ZDocumentMetaDateFormatSchema } from "@graffiti/shared/types/document-meta.ts";
import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import type { TUpdateTeamSettingsRequest } from "@graffiti/shared/types/team/update-team-settings.types.ts";
import { extractTeamSignatureSettings } from "@graffiti/shared/utils/teams.ts";
import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { isDeepEqual } from "remeda";
import { z } from "zod";

import type { TTeamSettings } from "./views";

/** Everything the team settings page saves with its one bar. */
export const ZTeamSettingsFormSchema = z.object({
  name: ZNameSchema,
  documentDateFormat: ZDocumentMetaDateFormatSchema,
  // Null means the signer's local time zone.
  documentTimezone: z.string().nullable(),
  delegateDocumentOwnership: z.boolean(),
  signatureTypes: z.array(z.nativeEnum(DocumentSignatureType)).min(1, {
    message: "At least one signature type must be enabled",
  }),
  allowDocumentRejection: z.boolean(),
  defaultRecipients: ZDefaultRecipientsSchema,
  aiFeaturesEnabled: z.boolean(),
  emailReplyTo: zEmail().nullable(),
  includeSenderDetails: z.boolean(),
  emailDocumentSettings: ZDocumentEmailSettingsSchema,
  envelopeExpirationPeriod: ZEnvelopeExpirationPeriod,
  reminderSettings: ZEnvelopeReminderSettings,
  includeSigningCertificate: z.boolean(),
  includeAuditLog: z.boolean(),
  /** By member id: their new role, or null to remove them. Members left as they are aren't in it. */
  memberChanges: z.record(z.string(), z.nativeEnum(TeamMemberRole).nullable()),
});

export type TTeamSettingsForm = z.infer<typeof ZTeamSettingsFormSchema>;

/** The form's values while it's being edited, before they're validated. */
export type TTeamSettingsFormInput = z.input<typeof ZTeamSettingsFormSchema>;

export type MemberChanges = TTeamSettingsForm["memberChanges"];

/** The form's values for a team as it's saved. */
export const getTeamSettingsForm = (name: string, settings: TTeamSettings): TTeamSettingsForm => {
  const dateFormat = ZDocumentMetaDateFormatSchema.safeParse(settings.documentDateFormat);

  return {
    name,
    documentDateFormat: dateFormat.success ? dateFormat.data : DEFAULT_DOCUMENT_DATE_FORMAT,
    documentTimezone: settings.documentTimezone,
    delegateDocumentOwnership: settings.delegateDocumentOwnership,
    signatureTypes: sortSignatureTypes(extractTeamSignatureSettings(settings)),
    allowDocumentRejection: settings.allowDocumentRejection,
    defaultRecipients: settings.defaultRecipients
      ? ZDefaultRecipientsSchema.parse(settings.defaultRecipients)
      : [],
    aiFeaturesEnabled: settings.aiFeaturesEnabled,
    emailReplyTo: settings.emailReplyTo,
    includeSenderDetails: settings.includeSenderDetails,
    emailDocumentSettings: {
      ...DEFAULT_DOCUMENT_EMAIL_SETTINGS,
      ...settings.emailDocumentSettings,
    },
    envelopeExpirationPeriod:
      settings.envelopeExpirationPeriod ?? DEFAULT_ENVELOPE_EXPIRATION_PERIOD,
    reminderSettings: settings.reminderSettings ?? DEFAULT_ENVELOPE_REMINDER_SETTINGS,
    includeSigningCertificate: settings.includeSigningCertificate,
    includeAuditLog: settings.includeAuditLog,
    memberChanges: {},
  };
};

/** In the order the picker lists them, so taking one out and putting it back leaves nothing to save. */
export const sortSignatureTypes = (types: ReadonlyArray<string>): Array<DocumentSignatureType> =>
  Object.values(DOCUMENT_SIGNATURE_TYPES)
    .map(({ value }) => value)
    .filter((value) => types.includes(value));

/** `changes` without those already true: someone else may have removed the member or given them the role. */
export const pruneMemberChanges = (
  changes: MemberChanges,
  members: ReadonlyArray<{ id: string; teamRole: TeamMemberRole }>,
): MemberChanges =>
  Object.fromEntries(
    Object.entries(changes).filter(([id, role]) =>
      members.some((member) => member.id === id && member.teamRole !== role),
    ),
  );

export type TeamSettingsChanges = {
  /** How many settings and members differ from what's saved. */
  count: number;
  name: string | null;
  settings: TUpdateTeamSettingsRequest["data"] | null;
  roles: ReadonlyArray<{ memberId: string; role: TeamMemberRole }>;
  removedMemberIds: ReadonlyArray<string>;
};

/** What saving `values` over `saved` has to write: only what changed, so it can't undo someone else's edit. */
export const getTeamSettingsChanges = (
  saved: TTeamSettingsForm,
  values: TTeamSettingsForm,
): TeamSettingsChanges => {
  const { name, signatureTypes, memberChanges, ...settings } = values;

  const changedKeys = SETTING_KEYS.filter(
    (key) => !isDeepEqual<unknown>(settings[key], saved[key]),
  );
  const hasSignatureChange = !isDeepEqual(signatureTypes, saved.signatureTypes);
  const settingCount = changedKeys.length + (hasSignatureChange ? 1 : 0);

  const members = Object.entries(memberChanges);

  return {
    count: (name === saved.name ? 0 : 1) + settingCount + members.length,
    name: name === saved.name ? null : name,
    settings:
      settingCount === 0
        ? null
        : {
            ...Object.fromEntries(changedKeys.map((key) => [key, settings[key]])),
            ...(hasSignatureChange && {
              typedSignatureEnabled: signatureTypes.includes(DocumentSignatureType.TYPE),
              drawSignatureEnabled: signatureTypes.includes(DocumentSignatureType.DRAW),
              uploadSignatureEnabled: signatureTypes.includes(DocumentSignatureType.UPLOAD),
            }),
          },
    roles: members.flatMap(([memberId, role]) => (role === null ? [] : [{ memberId, role }])),
    removedMemberIds: members.flatMap(([memberId, role]) => (role === null ? [memberId] : [])),
  };
};

const SETTING_KEYS = [
  "documentDateFormat",
  "documentTimezone",
  "delegateDocumentOwnership",
  "allowDocumentRejection",
  "defaultRecipients",
  "aiFeaturesEnabled",
  "emailReplyTo",
  "includeSenderDetails",
  "emailDocumentSettings",
  "envelopeExpirationPeriod",
  "reminderSettings",
  "includeSigningCertificate",
  "includeAuditLog",
] as const satisfies ReadonlyArray<keyof TTeamSettingsForm>;
