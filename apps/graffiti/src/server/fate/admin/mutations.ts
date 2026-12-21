import { adminDocumentMutations } from './documents/mutations';
import { adminOrganisationMutations } from './organisations/mutations';
import { adminTagMutations } from './tags/mutations';
import { adminUserMutations } from './users/mutations';

export * from './documents/mutations';
export * from './organisations/mutations';
export * from './tags/mutations';
export * from './users/mutations';

export const adminMutations = {
  ...adminDocumentMutations,
  ...adminOrganisationMutations,
  ...adminTagMutations,
  ...adminUserMutations,
};
