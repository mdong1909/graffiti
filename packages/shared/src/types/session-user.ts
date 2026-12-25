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
  signature: string | null;
  whatsappNumber: string | null;
  banned: boolean;
};

type SessionSummary = {
  id: number;
  expiresAt: Date;
};

export type SessionState = {
  session: SessionSummary;
  user: SessionUser;
};
