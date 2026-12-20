import { pgEnum } from 'drizzle-orm/pg-core';

import * as enums from '../enums';

const toTuple = <T extends Record<string, string>>(values: T) => {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- pgEnum needs a non-empty tuple and Object.values returns an array.
  return Object.values(values) as [T[keyof T], ...Array<T[keyof T]>];
};

export const identityProviderEnum = pgEnum('IdentityProvider', toTuple(enums.IdentityProvider));
export const roleEnum = pgEnum('Role', toTuple(enums.Role));
export const userSecurityAuditLogTypeEnum = pgEnum('UserSecurityAuditLogType', toTuple(enums.UserSecurityAuditLogType));
export const webhookTriggerEventsEnum = pgEnum('WebhookTriggerEvents', toTuple(enums.WebhookTriggerEvents));
export const webhookCallStatusEnum = pgEnum('WebhookCallStatus', toTuple(enums.WebhookCallStatus));
export const documentStatusEnum = pgEnum('DocumentStatus', toTuple(enums.DocumentStatus));
export const documentSourceEnum = pgEnum('DocumentSource', toTuple(enums.DocumentSource));
export const documentVisibilityEnum = pgEnum('DocumentVisibility', toTuple(enums.DocumentVisibility));
export const folderTypeEnum = pgEnum('FolderType', toTuple(enums.FolderType));
export const envelopeTypeEnum = pgEnum('EnvelopeType', toTuple(enums.EnvelopeType));
export const documentDataTypeEnum = pgEnum('DocumentDataType', toTuple(enums.DocumentDataType));
export const documentSigningOrderEnum = pgEnum('DocumentSigningOrder', toTuple(enums.DocumentSigningOrder));
export const documentDistributionMethodEnum = pgEnum(
  'DocumentDistributionMethod',
  toTuple(enums.DocumentDistributionMethod),
);
export const readStatusEnum = pgEnum('ReadStatus', toTuple(enums.ReadStatus));
export const sendStatusEnum = pgEnum('SendStatus', toTuple(enums.SendStatus));
export const signingStatusEnum = pgEnum('SigningStatus', toTuple(enums.SigningStatus));
export const recipientRoleEnum = pgEnum('RecipientRole', toTuple(enums.RecipientRole));
export const fieldTypeEnum = pgEnum('FieldType', toTuple(enums.FieldType));
export const organisationTypeEnum = pgEnum('OrganisationType', toTuple(enums.OrganisationType));
export const organisationGroupTypeEnum = pgEnum('OrganisationGroupType', toTuple(enums.OrganisationGroupType));
export const organisationMemberRoleEnum = pgEnum('OrganisationMemberRole', toTuple(enums.OrganisationMemberRole));
export const teamMemberRoleEnum = pgEnum('TeamMemberRole', toTuple(enums.TeamMemberRole));
export const organisationMemberInviteStatusEnum = pgEnum(
  'OrganisationMemberInviteStatus',
  toTuple(enums.OrganisationMemberInviteStatus),
);
export const templateTypeEnum = pgEnum('TemplateType', toTuple(enums.TemplateType));
export const backgroundJobStatusEnum = pgEnum('BackgroundJobStatus', toTuple(enums.BackgroundJobStatus));
export const backgroundJobTaskStatusEnum = pgEnum('BackgroundJobTaskStatus', toTuple(enums.BackgroundJobTaskStatus));
export const adminRuleModeEnum = pgEnum('AdminRuleMode', toTuple(enums.AdminRuleMode));
