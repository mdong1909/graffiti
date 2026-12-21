import { createPersonalOrganisation } from '../organisation/create-organisation';

/**
 * Runs after a self-service sign-up creates a user (email and password, or an OAuth provider),
 * from the `databaseHooks.user.create.after` hook in `apps/graffiti/auth.ts`.
 */
export const onCreateUserHook = async (user: { id: number }) => {
  await createPersonalOrganisation({ userId: user.id });

  return user;
};
