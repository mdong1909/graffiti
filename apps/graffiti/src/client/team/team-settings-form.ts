import { DEFAULT_DOCUMENT_DATE_FORMAT } from "@graffiti/shared/constants/date-formats.ts";
import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { ZDefaultRecipientsSchema } from "@graffiti/shared/types/default-recipients.ts";
import { ZDocumentMetaDateFormatSchema } from "@graffiti/shared/types/document-meta.ts";
import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import { ZMcstNumberSchema } from "@graffiti/shared/types/team/mcst-number.ts";
import { ZMemberAccessSchema } from "@graffiti/shared/types/team/member-access.ts";
import type { TUpdateTeamSettingsRequest } from "@graffiti/shared/types/team/update-team-settings.types.ts";
import { isDeepEqual } from "remeda";
import { z } from "zod";

import type { TTeamSettings } from "./views";

/** Everything the team settings page saves with its one bar. */
export const ZTeamSettingsFormSchema = z.object({
  name: ZNameSchema,
  mcstNumber: ZMcstNumberSchema,
  documentDateFormat: ZDocumentMetaDateFormatSchema,
  // Null means the signer's local time zone.
  documentTimezone: z.string().nullable(),
  delegateDocumentOwnership: z.boolean(),
  defaultRecipients: ZDefaultRecipientsSchema,
  includeSenderDetails: z.boolean(),
  includeSigningCertificate: z.boolean(),
  // The member new issues go to. Null while nobody was picked.
  issueOwnerId: z.number().nullable(),
  /** By member id: their new access, or null to remove them. Members left as they are aren't in it. */
  memberChanges: z.record(z.string(), ZMemberAccessSchema.nullable()),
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
    mcstNumber: settings.mcstNumber ?? "",
    documentDateFormat: dateFormat.success ? dateFormat.data : DEFAULT_DOCUMENT_DATE_FORMAT,
    documentTimezone: settings.documentTimezone,
    delegateDocumentOwnership: settings.delegateDocumentOwnership,
    defaultRecipients: settings.defaultRecipients
      ? ZDefaultRecipientsSchema.parse(settings.defaultRecipients)
      : [],
    includeSenderDetails: settings.includeSenderDetails,
    includeSigningCertificate: settings.includeSigningCertificate,
    issueOwnerId: settings.issueOwnerId,
    memberChanges: {},
  };
};

/** `changes` without those already true: someone else may have removed the member or given them the access. */
export const pruneMemberChanges = (
  changes: MemberChanges,
  members: ReadonlyArray<{ id: string } & MemberAccess>,
): MemberChanges =>
  Object.fromEntries(
    Object.entries(changes).filter(([id, access]) =>
      members.some((member) => member.id === id && !isSameAccess(member, access)),
    ),
  );

export const isSameAccess = (a: MemberAccess, b: MemberAccess | null) =>
  a.role === b?.role && a.isAdmin === b.isAdmin;

export type TeamSettingsChanges = {
  /** How many settings and members differ from what's saved. */
  count: number;
  name: string | null;
  settings: TUpdateTeamSettingsRequest["data"] | null;
  access: ReadonlyArray<{ memberId: string; access: MemberAccess }>;
  removedMemberIds: ReadonlyArray<string>;
};

/** What saving `values` over `saved` has to write: only what changed, so it can't undo someone else's edit. */
export const getTeamSettingsChanges = (
  saved: TTeamSettingsForm,
  values: TTeamSettingsForm,
): TeamSettingsChanges => {
  const { name, memberChanges, ...settings } = values;

  const changedKeys = SETTING_KEYS.filter(
    (key) => !isDeepEqual<unknown>(settings[key], saved[key]),
  );

  const members = Object.entries(memberChanges);

  return {
    count: (name === saved.name ? 0 : 1) + changedKeys.length + members.length,
    name: name === saved.name ? null : name,
    settings:
      changedKeys.length === 0
        ? null
        : Object.fromEntries(changedKeys.map((key) => [key, settings[key]])),
    access: members.flatMap(([memberId, access]) =>
      access === null ? [] : [{ memberId, access }],
    ),
    removedMemberIds: members.flatMap(([memberId, access]) => (access === null ? [memberId] : [])),
  };
};

const SETTING_KEYS = [
  "mcstNumber",
  "documentDateFormat",
  "documentTimezone",
  "delegateDocumentOwnership",
  "defaultRecipients",
  "includeSenderDetails",
  "includeSigningCertificate",
  "issueOwnerId",
] as const satisfies ReadonlyArray<keyof TTeamSettingsForm>;
