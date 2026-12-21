import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { createPasskeyStepUpOptions } from '@graffiti/lib/server-only/auth/passkey-step-up';
import { z } from 'zod';

import { defineAccountHandler } from '../../../src/server/account-route';

const ZPasskeyStepUpRequestSchema = z.object({
  preferredPasskeyId: z.number().optional(),
});

/**
 * WebAuthn options for a signed-in recipient to prove a passkey while signing, without a new session. Answers
 * `{ tokenReference, options }`.
 */
export const POST = defineAccountHandler(async ({ c, viewer }) => {
  const parsed = ZPasskeyStepUpRequestSchema.safeParse(await c.req.json().catch(() => ({})));

  if (!parsed.success) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: 'Invalid passkey step-up request',
    });
  }

  const result = await createPasskeyStepUpOptions({
    userId: viewer.id,
    preferredPasskeyId: parsed.data.preferredPasskeyId,
  });

  return Response.json(result);
});
