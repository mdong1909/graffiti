import { RecipientRole } from "../records/enums.ts";

// Roles that get fields, in the order selectors list them. CC, viewers and assistants sign nothing.
export const DISPLAYED_SIGNING_ROLES = [RecipientRole.SIGNER, RecipientRole.APPROVER] as const;

export const RECIPIENT_ROLES_DESCRIPTION = {
  [RecipientRole.APPROVER]: {
    actionVerb: `Approve`,
    actioned: `Approved`,
    progressiveVerb: `Approving`,
    roleName: `Approver`,
    roleNamePlural: `Approvers`,
  },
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
  [RecipientRole.VIEWER]: {
    actionVerb: `View`,
    actioned: `Viewed`,
    progressiveVerb: `Viewing`,
    roleName: `Viewer`,
    roleNamePlural: `Viewers`,
  },
  [RecipientRole.ASSISTANT]: {
    actionVerb: `Assist`,
    actioned: `Assisted`,
    progressiveVerb: `Assisting`,
    roleName: `Assistant`,
    roleNamePlural: `Assistants`,
  },
} satisfies Record<keyof typeof RecipientRole, Record<string, string>>;

export const RECIPIENT_ROLE_TO_EMAIL_TYPE = {
  [RecipientRole.SIGNER]: `SIGNING_REQUEST`,
  [RecipientRole.VIEWER]: `VIEW_REQUEST`,
  [RecipientRole.APPROVER]: `APPROVE_REQUEST`,
  [RecipientRole.ASSISTANT]: `ASSISTING_REQUEST`,
} as const;

export const RECIPIENT_ROLE_SIGNING_REASONS = {
  [RecipientRole.SIGNER]: "I am a signer of this document",
  [RecipientRole.APPROVER]: "I am an approver of this document",
  [RecipientRole.CC]: "I am required to receive a copy of this document",
  [RecipientRole.VIEWER]: "I am a viewer of this document",
  [RecipientRole.ASSISTANT]: "I am an assistant of this document",
} satisfies Record<keyof typeof RecipientRole, string>;
