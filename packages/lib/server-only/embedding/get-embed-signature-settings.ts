import { prisma } from '@documenso/prisma';

import { AppError, AppErrorCode } from '../../errors/app-error';

export type GetEmbedSignatureSettingsByTeamIdOptions = {
  teamId: number;
};

export const getEmbedSignatureSettingsByTeamId = async ({ teamId }: GetEmbedSignatureSettingsByTeamIdOptions) => {
  const team = await prisma.team.findFirst({
    where: {
      id: teamId,
    },
    select: {
      organisationId: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Team not found',
    });
  }

  return {
    organisationId: team.organisationId,
  };
};
