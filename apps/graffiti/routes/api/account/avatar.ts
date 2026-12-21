import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import type { SetAvatarImageOptions } from '@graffiti/lib/server-only/profile/set-avatar-image';
import { setAvatarImage } from '@graffiti/lib/server-only/profile/set-avatar-image';
import { base64 } from '@graffiti/lib/universal/base64';
import { z } from 'zod';

import { defineAccountHandler } from '../../../src/server/account-route';
import { AVATAR_MAX_BYTES } from '../../../src/shared/avatar';

const ZAvatarTargetSchema = z.object({
  teamId: z.coerce.number().int().min(1).optional(),
  organisationId: z.string().min(1).optional(),
});

/**
 * Sets or removes (no `file`) the avatar of the viewer, or of a team (`teamId`) or organisation (`organisationId`)
 * they manage; `setAvatarImage` checks that. Answers the new avatar image id, or null once removed.
 */
export const POST = defineAccountHandler(async ({ c, viewer, metadata }) => {
  const body = await readAvatarForm(c.req.raw);

  if (!body) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: 'Invalid avatar upload',
    });
  }

  const file = body.get('file');

  const target = ZAvatarTargetSchema.safeParse({
    teamId: body.get('teamId') ?? undefined,
    organisationId: body.get('organisationId') ?? undefined,
  });

  if (!target.success || (file !== null && !(file instanceof File))) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: 'Invalid avatar upload',
    });
  }

  if (file && file.size > AVATAR_MAX_BYTES) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: 'Uploaded file is too large',
    });
  }

  const { teamId, organisationId } = target.data;

  let avatarTarget: SetAvatarImageOptions['target'] = {
    type: 'user',
  };

  if (teamId) {
    avatarTarget = {
      type: 'team',
      teamId,
    };
  }

  if (organisationId) {
    avatarTarget = {
      type: 'organisation',
      organisationId,
    };
  }

  const avatarImageId = await setAvatarImage({
    userId: viewer.id,
    target: avatarTarget,
    bytes: file ? base64.encode(new Uint8Array(await file.arrayBuffer())) : null,
    requestMetadata: metadata,
  });

  return Response.json({
    avatarImageId,
  });
});

// A removal of the viewer's own avatar sends no fields, which some clients send as an empty body rather than an
// empty form. Anything else that fails to parse (a truncated upload) must not fall through to that removal.
const readAvatarForm = async (request: Request): Promise<FormData | null> => {
  if (request.headers.get('content-type')?.startsWith('multipart/form-data')) {
    return await request.formData().catch(() => null);
  }

  const text = await request.text().catch(() => null);

  return text === '' ? new FormData() : null;
};
