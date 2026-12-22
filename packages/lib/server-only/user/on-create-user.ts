import { createPersonalTeam } from "../team/create-team";

/**
 * Runs after a self-service sign-up creates a user (email and password, or an OAuth provider),
 * from the `databaseHooks.user.create.after` hook in `apps/graffiti/auth.ts`.
 */
export const onCreateUserHook = async (user: { id: number }) => {
  await createPersonalTeam({ userId: user.id });

  return user;
};
