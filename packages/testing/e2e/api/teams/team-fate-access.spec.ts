import fs from 'node:fs';
import path from 'node:path';

import { TeamMemberRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { organisationMembers, teamEmails, teamGlobalSettings, teams } from '@graffiti/db/schema';
import { seedTeam, seedTeamEmailVerification, seedTeamMember } from '@graffiti/db/seed/teams';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { AppErrorCode } from '@graffiti/lib/errors/app-error';
import { and, eq } from 'drizzle-orm';
import { getAppUrl } from '../../fixtures/app-url';
import { expect, test } from '../../fixtures/test';
import type { APIRequestContext, Page } from '../../fixtures/test';

import { newAnonymousApi } from '../../fixtures/api-contexts';
import { apiSignInAs } from '../../fixtures/api-seeds';
import { apiSignin, WEBAPP_ORIGIN_HEADERS } from '../../fixtures/authentication';
import { callFate } from '../../fixtures/fate';
import { appErrorCodeOf } from '../../fixtures/teams';

test.describe.configure({ mode: 'parallel' });

const LOGO_PATH = path.join(__dirname, '../../../../assets/logo.png');

const readTeamMembers = async (api: APIRequestContext | Page, teamId: number) =>
  await callFate(api, {
    kind: 'query',
    name: 'teamMembers',
    args: {
      teamId,
    },
    select: ['id', 'count', 'members.email'],
  });

const updateTeamSettings = async (api: APIRequestContext | Page, teamId: number) =>
  await callFate(api, {
    kind: 'mutation',
    name: 'team.updateSettings',
    input: {
      teamId,
      data: {
        includeAuditLog: true,
      },
    },
    select: ['id'],
  });

const deleteTeamMember = async (api: APIRequestContext | Page, teamId: number, memberId: string) =>
  await callFate(api, {
    kind: 'mutation',
    name: 'teamMember.delete',
    input: {
      teamId,
      memberId,
    },
    select: ['id'],
  });

const uploadTeamLogo = async (api: APIRequestContext | Page, teamId: number) => {
  const request = 'context' in api ? api.context().request : api;

  return await request.post(`${getAppUrl()}/api/branding/logo/team/upload`, {
    headers: WEBAPP_ORIGIN_HEADERS,
    multipart: {
      teamId: String(teamId),
      brandingLogo: {
        name: 'logo.png',
        mimeType: 'image/png',
        buffer: fs.readFileSync(LOGO_PATH),
      },
    },
  });
};

const findBrandingLogo = async (teamId: number) => {
  const team = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, teamId),
      with: {
        teamGlobalSettings: true,
      },
    }),
    'team',
  );

  return team.teamGlobalSettings?.brandingLogo ?? '';
};

const findIncludeAuditLog = async (teamId: number) => {
  const team = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, teamId),
      columns: {
        teamGlobalSettingsId: true,
      },
    }),
    'team',
  );

  const settings = await db.query.teamGlobalSettings.findFirst({
    where: eq(teamGlobalSettings.id, team.teamGlobalSettingsId),
  });

  return settings?.includeAuditLog ?? null;
};

test('[TEAMS_FATE]: a signed-out caller can neither read members nor change settings', async () => {
  const { team, owner } = await seedTeam();
  const api = await newAnonymousApi();

  expect(await readTeamMembers(api, team.id)).toMatchObject({
    ok: false,
    error: {
      code: 'UNAUTHORIZED',
    },
  });
  expect((await updateTeamSettings(api, team.id)).ok).toBe(false);
  expect(JSON.stringify(await readTeamMembers(api, team.id))).not.toContain(owner.email);

  await api.dispose();
});

test('[TEAMS_FATE]: a user from another organisation cannot read the members or change the team', async ({ page }) => {
  const { team, owner } = await seedTeam();
  const { user: outsider } = await seedUser();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });

  await apiSignin({ page, email: outsider.email, redirectPath: null });

  const members = await readTeamMembers(page, team.id);

  expect(members.ok ? members.data : null).toBeNull();
  expect(JSON.stringify(members)).not.toContain(owner.email);

  expect((await updateTeamSettings(page, team.id)).ok).toBe(false);
  expect(await findIncludeAuditLog(team.id)).toBeNull();

  const { id: memberId } = assertFound(
    await db.query.organisationMembers.findFirst({
      where: and(
        eq(organisationMembers.userId, member.id),
        eq(organisationMembers.organisationId, team.organisationId),
      ),
    }),
    'organisation member',
  );

  expect((await deleteTeamMember(page, team.id, memberId)).ok).toBe(false);
  expect(JSON.stringify(await readTeamMembersAs(owner.email, team.id))).toContain(member.email);
});

test('[TEAMS_FATE]: a team member below manager can read the members but not change settings', async ({ page }) => {
  const { team, owner } = await seedTeam();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });

  await apiSignin({ page, email: member.email, redirectPath: null });

  const members = await readTeamMembers(page, team.id);

  expect(JSON.stringify(members)).toContain(owner.email);

  const update = await updateTeamSettings(page, team.id);

  expect(appErrorCodeOf(update)).toBe(AppErrorCode.UNAUTHORIZED);
  expect(await findIncludeAuditLog(team.id)).toBeNull();
});

test('[TEAMS_FATE]: only a manager of the team can upload its branding logo', async ({ page }) => {
  const { team } = await seedTeam();
  const { team: otherTeam, owner: otherOwner } = await seedTeam();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });

  const anonymous = await newAnonymousApi();
  const signedOut = await uploadTeamLogo(anonymous, team.id);

  await anonymous.dispose();

  expect(signedOut.status()).toBe(401);

  await apiSignin({ page, email: member.email, redirectPath: null });

  const asMember = await uploadTeamLogo(page, team.id);

  expect(asMember.ok()).toBe(false);
  expect(await asMember.json()).toMatchObject({
    code: AppErrorCode.UNAUTHORIZED,
  });

  await apiSignin({ page, email: otherOwner.email, redirectPath: null });

  expect((await uploadTeamLogo(page, team.id)).ok()).toBe(false);
  expect(await findBrandingLogo(team.id)).toBe('');

  // Positive control: the same request succeeds for the caller's own team.
  expect((await uploadTeamLogo(page, otherTeam.id)).ok()).toBe(true);
  expect(await findBrandingLogo(otherTeam.id)).not.toBe('');
});

test('[TEAMS_FATE]: the team email verify route needs a real token and accepts it once', async ({ request }) => {
  const { team } = await seedTeam();
  const verification = await seedTeamEmailVerification({ email: `verify-${team.id}@example.com`, teamId: team.id });

  const verify = async (token: unknown) =>
    await request.post(`${getAppUrl()}/api/team-email/verify`, {
      headers: {
        ...WEBAPP_ORIGIN_HEADERS,
        'content-type': 'application/json',
      },
      data: JSON.stringify({ token }),
    });

  const malformed = await verify(42);

  expect(malformed.status()).toBe(400);

  const wrongToken = await verify(`${verification.token}-forged`);

  expect(await wrongToken.json()).toMatchObject({
    code: AppErrorCode.NOT_FOUND,
  });

  expect((await verify(verification.token)).ok()).toBe(true);

  const replay = await verify(verification.token);

  expect(await replay.json()).toMatchObject({
    code: AppErrorCode.INVALID_REQUEST,
  });

  const teamEmail = await db.query.teamEmails.findFirst({
    where: eq(teamEmails.teamId, team.id),
  });

  expect(teamEmail?.email).toBe(verification.email);
});

const readTeamMembersAs = async (email: string, teamId: number) => {
  const api = await apiSignInAs({ email });
  const result = await readTeamMembers(api, teamId);

  await api.dispose();

  return result;
};
