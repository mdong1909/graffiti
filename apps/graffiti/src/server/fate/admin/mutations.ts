import { adminDocumentMutations } from './documents/mutations';
import { adminTagMutations } from './tags/mutations';
import { adminTeamMutations } from './teams/mutations';
import { adminUserMutations } from './users/mutations';

export * from './documents/mutations';
export * from './tags/mutations';
export * from './teams/mutations';
export * from './users/mutations';

export const adminMutations = {
  ...adminDocumentMutations,
  ...adminTeamMutations,
  ...adminTagMutations,
  ...adminUserMutations,
};
