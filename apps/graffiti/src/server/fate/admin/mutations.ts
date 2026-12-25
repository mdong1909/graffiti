import { adminUserMutations } from "./users/mutations";

export * from "./users/mutations";

export const adminMutations = {
  ...adminUserMutations,
};
