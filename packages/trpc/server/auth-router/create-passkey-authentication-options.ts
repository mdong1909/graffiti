import { createPasskeyStepUpOptions } from '@graffiti/lib/server-only/auth/passkey-step-up';

import { authenticatedProcedure } from '../trpc';
import {
  ZCreatePasskeyAuthenticationOptionsRequestSchema,
  ZCreatePasskeyAuthenticationOptionsResponseSchema,
} from './create-passkey-authentication-options.types';

export const createPasskeyAuthenticationOptionsRoute = authenticatedProcedure
  .input(ZCreatePasskeyAuthenticationOptionsRequestSchema)
  .output(ZCreatePasskeyAuthenticationOptionsResponseSchema)
  .mutation(async ({ ctx, input }) => {
    return await createPasskeyStepUpOptions({
      userId: ctx.user.id,
      preferredPasskeyId: input?.preferredPasskeyId,
    });
  });
