import { RecipientRole } from "../records/enums.ts";

// Roles that get fields. Someone who gets a copy signs nothing.
export const DISPLAYED_SIGNING_ROLES = [RecipientRole.SIGNER] as const;

export const RECIPIENT_ROLES_DESCRIPTION = {
  [RecipientRole.CC]: {
    actionVerb: `CC`,
    actioned: `CC'd`,
    progressiveVerb: `CC`,
    roleName: `Cc`,
    roleNamePlural: `Ccers`,
  },
  [RecipientRole.SIGNER]: {
    actionVerb: `Sign`,
    actioned: `Signed`,
    progressiveVerb: `Signing`,
    roleName: `Signer`,
    roleNamePlural: `Signers`,
  },
} satisfies Record<keyof typeof RecipientRole, Record<string, string>>;

export const RECIPIENT_ROLE_TO_EMAIL_TYPE = {
  [RecipientRole.SIGNER]: `SIGNING_REQUEST`,
} as const;
