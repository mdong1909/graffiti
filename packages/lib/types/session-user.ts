/**
 * The user object to pass around the app.
 *
 * Do not put anything sensitive in here since it will be public.
 */
export type SessionUser = {
  id: number;
  name: string;
  email: string;
  emailVerified: boolean;
  avatarImageId: string | null;
  twoFactorEnabled: boolean;
  /**
   * Better Auth's admin plugin keeps a user's roles as one comma-separated string.
   */
  role: string;
  signature: string | null;
  banned: boolean;
};

export type SessionSummary = {
  id: number;
  expiresAt: Date;
};

export type SessionState = {
  session: SessionSummary;
  user: SessionUser;
};
