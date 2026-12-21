import { adminDocumentMutations } from './documents/mutations';
import { adminOrganisationMutations } from './organisations/mutations';
import { adminRuleMutations } from './rules/mutations';
import { adminUserMutations } from './users/mutations';

export * from './documents/mutations';
export * from './organisations/mutations';
export * from './rules/mutations';
export * from './users/mutations';

export const adminMutations = {
  ...adminDocumentMutations,
  ...adminOrganisationMutations,
  ...adminRuleMutations,
  ...adminUserMutations,
};
