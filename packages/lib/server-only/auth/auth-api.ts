/**
 * The calls into Better Auth that package code makes. `void/auth` types cannot be imported into a
 * package (they pull in `@cloudflare/workers-types`), so the app builds this from `getAuth(c).api`
 * and hands it to the tRPC context.
 */
export type AuthServerApi = {
  /**
   * Emails the person a link to set a password. `redirectTo` is where the link lands.
   */
  requestPasswordReset: (options: { email: string; redirectTo: string }) => Promise<void>;
};
