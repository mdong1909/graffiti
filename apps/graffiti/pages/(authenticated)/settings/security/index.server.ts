import { getUserAuthMethods } from '@graffiti/lib/server-only/user/get-user-auth-methods';
import { UserAuthMethod } from '@graffiti/lib/types/user-auth-method';
import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

import { requireSession } from '../../../../src/server/require-session';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Security' }));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);

  const authMethods = await getUserAuthMethods({ userId: user.id });

  return {
    hasEmailPasswordAccount: authMethods.includes(UserAuthMethod.PASSWORD),
  };
});
