import type { SessionState } from "@graffiti/shared/types/session-user.ts";

/**
 * What both `void/auth`'s `getSession()` (server) and Better Auth's client `getSession()` return;
 * the plugin fields are optional because the client's type does not carry them.
 */
type AuthStateLike = {
  session: {
    id: string;
    expiresAt: Date;
  };
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    avatarImageId?: string | null;
    twoFactorEnabled?: boolean | null;
    signature?: string | null;
    whatsappNumber?: string | null;
    banned?: boolean | null;
  };
};

/**
 * Better Auth keeps ids as strings even with serial ids; the app types them as numbers.
 */
export const toSessionState = (state: AuthStateLike | null): SessionState | null => {
  if (!state) {
    return null;
  }

  const { session, user } = state;

  return {
    session: {
      id: Number(session.id),
      expiresAt: session.expiresAt,
    },
    user: {
      id: Number(user.id),
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      avatarImageId: user.avatarImageId ?? null,
      twoFactorEnabled: user.twoFactorEnabled ?? false,
      signature: user.signature ?? null,
      whatsappNumber: user.whatsappNumber ?? null,
      banned: user.banned ?? false,
    },
  };
};
