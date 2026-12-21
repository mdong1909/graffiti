import { ADMIN_CREATED_ACCOUNT_REDIRECT } from '@graffiti/lib/server-only/auth/send-reset-password-email';
import { createAdminUser } from '@graffiti/lib/server-only/user/create-admin-user';

import { adminProcedure } from '../trpc';
import { ZCreateUserRequestSchema, ZCreateUserResponseSchema } from './create-user.types';

export const createUserRoute = adminProcedure
  .input(ZCreateUserRequestSchema)
  .output(ZCreateUserResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { email, name } = input;

    const user = await createAdminUser({
      name,
      email,
    });

    ctx.logger.info({
      createdUserId: user.id,
    });

    await ctx.auth.requestPasswordReset({
      email: user.email,
      redirectTo: ADMIN_CREATED_ACCOUNT_REDIRECT,
    });

    return {
      userId: user.id,
    };
  });
