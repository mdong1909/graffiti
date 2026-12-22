import { adminDocumentMutations } from "./documents/mutations";
import { adminTeamMutations } from "./teams/mutations";
import { adminUserMutations } from "./users/mutations";

export * from "./documents/mutations";
export * from "./teams/mutations";
export * from "./users/mutations";

export const adminMutations = {
  ...adminDocumentMutations,
  ...adminTeamMutations,
  ...adminUserMutations,
};
