import { db } from '@graffiti/db/node';
import { users } from '@graffiti/db/schema';
import { assertFound } from '@graffiti/db/seed/utils';
import { AppError } from '@graffiti/lib/errors/app-error';
import { eq } from 'drizzle-orm';
import { apiSignInAs } from './api-seeds';
import { callFate } from './fate';
import type { FateResult } from './fate';

type CreateTeamOptions = {
  userId: number;
  teamName: string;
  teamUrl: string;
  organisationId: string;
  inheritMembers: boolean;
};

/** Creates a team the way the organisation's create-team dialog does, signed in as `userId`. */
export const createTeam = async ({ userId, teamName, teamUrl, organisationId, inheritMembers }: CreateTeamOptions) => {
  const user = assertFound(
    await db.query.users.findFirst({
      where: eq(users.id, userId),
      columns: {
        email: true,
      },
    }),
    'user',
  );

  const api = await apiSignInAs(user);

  const result = await callFate(api, {
    kind: 'mutation',
    name: 'team.create',
    input: {
      organisationId,
      teamName,
      teamUrl,
      inheritMembers,
    },
    select: ['id'],
  });

  await api.dispose();

  if (!result.ok) {
    throw new Error(`team.create failed: ${result.error.code} ${result.error.message}`);
  }
};

/** The library's `AppError` code a fate refusal carries, or null for a success or a refusal without one. */
export const appErrorCodeOf = (result: FateResult) =>
  result.ok ? null : (AppError.parseFromJSON(result.error.issues?.appError)?.code ?? null);
