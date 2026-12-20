import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '@documenso/lib/constants/teams';
import { AppError, AppErrorCode } from '@documenso/lib/errors/app-error';
import { buildTeamWhereQuery } from '@documenso/lib/utils/teams';
import { prisma } from '@documenso/prisma';
import { WebhookTriggerEvents } from '@prisma/client';
import { z } from 'zod';

import { logger } from '../../../utils/logger';
import { assertNotPrivateUrl } from '../assert-webhook-url';
import { validateApiToken } from './validateApiToken';

const ZZapierSubscribeBodySchema = z.object({
  webhookUrl: z.string().url(),
  eventTrigger: z.nativeEnum(WebhookTriggerEvents),
});

export const subscribeHandler = async (req: Request) => {
  try {
    const authorization = req.headers.get('authorization');

    if (!authorization) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, { message: 'Unauthorized' });
    }

    const { webhookUrl, eventTrigger } = ZZapierSubscribeBodySchema.parse(await req.json());

    await assertNotPrivateUrl(webhookUrl);

    const result = await validateApiToken({ authorization }).catch(() => {
      throw new AppError(AppErrorCode.UNAUTHORIZED, { message: 'Unauthorized' });
    });

    const userId = result.userId ?? result.user.id;
    const teamId = result.teamId ?? undefined;

    // Re-verify the token holder still has MANAGE_TEAM on the team, mirroring the
    // tRPC webhook mutations (create-webhook.ts). Guards against stale-privilege
    // use of a token minted while the holder was privileged.
    const team = await prisma.team.findFirst({
      where: buildTeamWhereQuery({
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_TEAM'],
      }),
    });

    if (!team) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: 'You do not have permission to manage webhooks for this team',
      });
    }

    const createdWebhook = await prisma.webhook.create({
      data: {
        webhookUrl,
        eventTriggers: [eventTrigger],
        secret: null,
        enabled: true,
        userId,
        teamId,
      },
    });

    return Response.json(createdWebhook);
  } catch (error) {
    if (error instanceof AppError) {
      // Map authorization failures to 401, keep other AppErrors as 400 to
      // preserve the existing Zapier contract (e.g. invalid webhook URL).
      const status = error.code === AppErrorCode.UNAUTHORIZED ? 401 : 400;

      return Response.json({ message: error.message }, { status });
    }

    logger.error(error);

    return Response.json(
      {
        message: 'Internal Server Error',
      },
      { status: 500 },
    );
  }
};
