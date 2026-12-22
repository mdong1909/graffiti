import type { User } from "../records/rows.ts";

export const ADMIN_ROLE = "admin";

// Better Auth's admin plugin stores a user's roles as one comma-separated string.
export const isAdmin = (user: Pick<User, "role">) =>
  (user.role ?? "").split(",").includes(ADMIN_ROLE);
