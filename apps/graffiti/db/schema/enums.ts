import * as enums from "@graffiti/shared/records/enums.ts";
import { pgEnum } from "drizzle-orm/pg-core";

const toTuple = <T extends Record<string, string>>(values: T) => {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- pgEnum needs a non-empty tuple and Object.values returns an array.
  return Object.values(values) as [T[keyof T], ...Array<T[keyof T]>];
};

export const userSecurityAuditLogTypeEnum = pgEnum(
  "UserSecurityAuditLogType",
  toTuple(enums.UserSecurityAuditLogType),
);
export const documentStatusEnum = pgEnum("DocumentStatus", toTuple(enums.DocumentStatus));
export const documentSourceEnum = pgEnum("DocumentSource", toTuple(enums.DocumentSource));
export const folderTypeEnum = pgEnum("FolderType", toTuple(enums.FolderType));
export const envelopeTypeEnum = pgEnum("EnvelopeType", toTuple(enums.EnvelopeType));
export const documentSigningOrderEnum = pgEnum(
  "DocumentSigningOrder",
  toTuple(enums.DocumentSigningOrder),
);
export const documentDistributionMethodEnum = pgEnum(
  "DocumentDistributionMethod",
  toTuple(enums.DocumentDistributionMethod),
);
export const readStatusEnum = pgEnum("ReadStatus", toTuple(enums.ReadStatus));
export const sendStatusEnum = pgEnum("SendStatus", toTuple(enums.SendStatus));
export const signingStatusEnum = pgEnum("SigningStatus", toTuple(enums.SigningStatus));
export const recipientRoleEnum = pgEnum("RecipientRole", toTuple(enums.RecipientRole));
export const identityConfirmationPurposeEnum = pgEnum(
  "IdentityConfirmationPurpose",
  toTuple(enums.IdentityConfirmationPurpose),
);
export const identityConfirmationMethodEnum = pgEnum(
  "IdentityConfirmationMethod",
  toTuple(enums.IdentityConfirmationMethod),
);
export const fieldTypeEnum = pgEnum("FieldType", toTuple(enums.FieldType));
export const teamMemberRoleEnum = pgEnum("TeamMemberRole", toTuple(enums.TeamMemberRole));
export const teamMemberInviteStatusEnum = pgEnum(
  "TeamMemberInviteStatus",
  toTuple(enums.TeamMemberInviteStatus),
);
export const suggestionStatusEnum = pgEnum("SuggestionStatus", toTuple(enums.SuggestionStatus));
export const filedValueSetByEnum = pgEnum("FiledValueSetBy", toTuple(enums.FiledValueSetBy));
export const fileVersionKindEnum = pgEnum("FileVersionKind", toTuple(enums.FileVersionKind));
export const templateTypeEnum = pgEnum("TemplateType", toTuple(enums.TemplateType));
