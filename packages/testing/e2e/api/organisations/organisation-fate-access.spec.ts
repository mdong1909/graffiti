import { OrganisationMemberInviteStatus, OrganisationMemberRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { organisationClaims, organisationMemberInvites } from '@graffiti/db/schema';
import { seedOrganisationMembers } from '@graffiti/db/seed/organisations';
import { seedUser } from '@graffiti/db/seed/users';
import { AppError } from '@graffiti/lib/errors/app-error';
import { generateDatabaseId, nanoid } from '@graffiti/lib/universal/id';
import { eq } from 'drizzle-orm';
import { getAppUrl } from '../../fixtures/app-url';
import { apiSignin, WEBAPP_ORIGIN_HEADERS } from '../../fixtures/authentication';
import { callFate } from '../../fixtures/fate';
import type { FateResult } from '../../fixtures/fate';
import { expect, test } from '../../fixtures/test';

test.describe.configure({
  mode: 'parallel',
});

const ANALYTICS_FIELDS = ['overview', 'documentsOverTime', 'statusBreakdown', 'teamActivity'];

const seedScenario = async () => {
  const { user: owner, organisation, team } = await seedUser();

  const [member, manager] = await seedOrganisationMembers({
    organisationId: organisation.id,
    members: [
      { organisationRole: OrganisationMemberRole.MEMBER },
      { organisationRole: OrganisationMemberRole.MANAGER },
    ],
  });

  const { user: outsider, organisation: outsiderOrganisation } = await seedUser();

  return {
    owner,
    organisation,
    team,
    member,
    manager,
    outsider,
    outsiderOrganisation,
  };
};

const appErrorCode = (result: FateResult) =>
  result.ok ? undefined : AppError.parseFromJSON(result.error.issues?.appError)?.code;

const queryAnalytics = async (page: Parameters<typeof callFate>[0], organisationId: string) =>
  await callFate(page, {
    kind: 'query',
    name: 'organisationAnalytics',
    args: {
      organisationId,
      range: '30d',
      timezone: 'UTC',
    },
    select: ANALYTICS_FIELDS,
  });

test.describe('[ORGANISATION_FATE]: signed out', () => {
  test("refuses organisation reads, mutations and the session's organisations", async ({ request }) => {
    const { organisation } = await seedScenario();

    const read = await callFate(request, {
      kind: 'query',
      name: 'organisation',
      args: {
        url: organisation.url,
      },
      select: ['id', 'name'],
    });

    expect(read).toMatchObject({
      ok: false,
      error: {
        code: 'UNAUTHORIZED',
      },
    });

    const leave = await callFate(request, {
      kind: 'mutation',
      name: 'organisation.leave',
      input: {
        organisationId: organisation.id,
      },
      select: ['id'],
    });

    expect(leave.ok).toBe(false);

    const session = await callFate(request, {
      kind: 'query',
      name: 'viewer',
      select: ['id', 'organisationSession'],
    });

    expect(session).toMatchObject({
      ok: false,
      error: {
        code: 'UNAUTHORIZED',
      },
    });

    const logo = await request.post(`${getAppUrl()}/api/branding/logo/organisation/${organisation.id}`, {
      headers: WEBAPP_ORIGIN_HEADERS,
      multipart: {},
    });

    expect(logo.status()).toBe(401);
  });
});

test.describe('[ORGANISATION_FATE]: session organisations', () => {
  test("reads the viewer's own organisations and teams and none of another's", async ({ page }) => {
    const { owner, organisation, team, outsiderOrganisation } = await seedScenario();

    await apiSignin({ page, email: owner.email, redirectPath: null });

    const result = await callFate(page, {
      kind: 'query',
      name: 'viewer',
      select: ['id', 'organisationSession'],
    });

    expect(result).toMatchObject({
      ok: true,
      data: {
        id: owner.id,
      },
    });

    const { organisationSession } = (result.ok ? result.data : {}) as { organisationSession: string };
    const organisations = JSON.parse(organisationSession) as Array<{
      id: string;
      teams: Array<{ id: number }>;
    }>;

    expect(organisations.map(({ id }) => id)).toEqual([organisation.id]);
    expect(organisations[0]?.teams.map(({ id }) => id)).toEqual([team.id]);
    expect(organisationSession).not.toContain(outsiderOrganisation.id);
  });
});

test.describe('[ORGANISATION_FATE]: another organisation', () => {
  test('reads nothing of an organisation the viewer is not a member of', async ({ page }) => {
    const { organisation, outsider } = await seedScenario();

    await apiSignin({ page, email: outsider.email, redirectPath: null });

    const byUrl = await callFate(page, {
      kind: 'query',
      name: 'organisation',
      args: {
        url: organisation.url,
      },
      select: ['id', 'name', 'settings.brandingCss', 'quotaFlags.isDocumentQuotaExceeded'],
    });

    expect(byUrl).toMatchObject({
      ok: true,
      data: null,
    });

    const members = await callFate(page, {
      kind: 'query',
      name: 'organisationMembers',
      args: {
        organisationId: organisation.id,
      },
      select: ['count', 'members.email'],
    });

    expect(members).toMatchObject({
      ok: true,
      data: null,
    });

    const groups = await callFate(page, {
      kind: 'query',
      name: 'organisationGroups',
      args: {
        organisationId: organisation.id,
      },
      select: ['count', 'groups.name'],
    });

    expect(groups).toMatchObject({
      ok: true,
      data: null,
    });

    const list = await callFate(page, {
      kind: 'query',
      name: 'organisations',
      select: ['organisations.id'],
    });

    expect(JSON.stringify(list)).not.toContain(organisation.id);
  });

  test('cannot rename, invite into or change the settings of another organisation', async ({ page }) => {
    const { organisation, outsider } = await seedScenario();

    await apiSignin({ page, email: outsider.email, redirectPath: null });

    const rename = await callFate(page, {
      kind: 'mutation',
      name: 'organisation.update',
      input: {
        organisationId: organisation.id,
        data: {
          name: 'Taken over',
          url: `taken-${Math.random().toString(36).slice(2, 10)}`,
        },
      },
      select: ['id'],
    });

    expect(appErrorCode(rename)).toBe('NOT_FOUND');

    const invite = await callFate(page, {
      kind: 'mutation',
      name: 'organisationInvite.createMany',
      input: {
        organisationId: organisation.id,
        invitations: [
          {
            email: `intruder-${nanoid(8).toLowerCase()}@test.graffiti.test`,
            organisationRole: OrganisationMemberRole.ADMIN,
          },
        ],
      },
      select: ['id'],
    });

    expect(invite.ok).toBe(false);

    const settings = await callFate(page, {
      kind: 'mutation',
      name: 'organisation.updateSettings',
      input: {
        organisationId: organisation.id,
        data: {
          brandingCss: 'body { display: none; }',
        },
      },
      select: ['id'],
    });

    expect(settings.ok).toBe(false);

    const logo = await page.context().request.post(`${getAppUrl()}/api/branding/logo/organisation/${organisation.id}`, {
      headers: WEBAPP_ORIGIN_HEADERS,
      multipart: {},
    });

    expect(logo.ok()).toBe(false);
  });
});

test.describe('[ORGANISATION_FATE]: lower roles', () => {
  test('a member reads the settings but not the invites, the SSO portal or analytics', async ({ page }) => {
    const { organisation, member } = await seedScenario();

    await apiSignin({ page, email: member.email, redirectPath: null });

    const read = await callFate(page, {
      kind: 'query',
      name: 'organisation',
      args: {
        url: organisation.url,
      },
      select: ['id', 'settings.documentLanguage', 'authenticationPortal.clientId'],
    });

    expect(read).toMatchObject({
      ok: true,
      data: {
        id: organisation.id,
        settings: {
          documentLanguage: expect.any(String),
        },
        authenticationPortal: null,
      },
    });

    const invites = await callFate(page, {
      kind: 'query',
      name: 'organisationMemberInvites',
      args: {
        organisationId: organisation.id,
      },
      select: ['count', 'invites.email'],
    });

    expect(invites).toMatchObject({
      ok: true,
      data: null,
    });

    expect(appErrorCode(await queryAnalytics(page, organisation.id))).toBe('UNAUTHORIZED');
  });

  test('a member cannot change settings and a manager cannot read analytics', async ({ page }) => {
    const { organisation, member, manager } = await seedScenario();

    await apiSignin({ page, email: member.email, redirectPath: null });

    const settings = await callFate(page, {
      kind: 'mutation',
      name: 'organisation.updateSettings',
      input: {
        organisationId: organisation.id,
        data: {
          brandingCss: 'body { display: none; }',
        },
      },
      select: ['id'],
    });

    expect(settings.ok).toBe(false);

    await apiSignin({ page, email: manager.email, redirectPath: null });

    expect(appErrorCode(await queryAnalytics(page, organisation.id))).toBe('UNAUTHORIZED');
  });

  test('an admin reads analytics and the SSO portal once the claim allows it', async ({ page }) => {
    const { organisation, owner, team } = await seedScenario();

    await db
      .update(organisationClaims)
      .set({
        flags: {
          authenticationPortal: true,
        },
      })
      .where(eq(organisationClaims.id, organisation.organisationClaim.id));

    await apiSignin({ page, email: owner.email, redirectPath: null });

    const analytics = await queryAnalytics(page, organisation.id);

    expect(analytics.ok).toBe(true);
    expect(JSON.stringify(analytics)).toContain(team.name);

    const portal = await callFate(page, {
      kind: 'query',
      name: 'organisation',
      args: {
        url: organisation.url,
      },
      select: ['id', 'authenticationPortal.clientSecretProvided'],
    });

    expect(portal).toMatchObject({
      ok: true,
      data: {
        authenticationPortal: {
          clientSecretProvided: false,
        },
      },
    });
  });
});

test.describe('[ORGANISATION_FATE]: invites', () => {
  test('lists only the invites sent to the viewer and declines one by its token', async ({ page }) => {
    const { organisation, outsider } = await seedScenario();

    const ownToken = nanoid(32);
    const otherToken = nanoid(32);

    await db.insert(organisationMemberInvites).values([
      {
        id: generateDatabaseId('member_invite'),
        email: outsider.email,
        token: ownToken,
        organisationId: organisation.id,
        organisationRole: OrganisationMemberRole.MEMBER,
      },
      {
        id: generateDatabaseId('member_invite'),
        email: `someone-else-${nanoid(8).toLowerCase()}@test.graffiti.test`,
        token: otherToken,
        organisationId: organisation.id,
        organisationRole: OrganisationMemberRole.MEMBER,
      },
    ]);

    await apiSignin({ page, email: outsider.email, redirectPath: null });

    const invitations = await callFate(page, {
      kind: 'query',
      name: 'organisationInvitations',
      args: {
        status: OrganisationMemberInviteStatus.PENDING,
      },
      select: ['invitations.token', 'invitations.organisation.name'],
    });

    const body = JSON.stringify(invitations);

    expect(body).toContain(ownToken);
    expect(body).not.toContain(otherToken);

    const decline = await page.context().request.post(`${getAppUrl()}/api/invite/${ownToken}/decline`, {
      headers: WEBAPP_ORIGIN_HEADERS,
    });

    expect(decline.ok()).toBe(true);

    const invite = await db.query.organisationMemberInvites.findFirst({
      where: eq(organisationMemberInvites.token, ownToken),
    });

    expect(invite?.status).toBe(OrganisationMemberInviteStatus.DECLINED);
  });

  test('refuses an unknown token and a cross-site post', async ({ request }) => {
    const unknown = await request.post(`${getAppUrl()}/api/invite/${nanoid(32)}/accept`, {
      headers: WEBAPP_ORIGIN_HEADERS,
    });

    expect(unknown.ok()).toBe(false);
    expect(unknown.status()).toBeLessThan(500);

    const crossSite = await request.post(`${getAppUrl()}/api/invite/${nanoid(32)}/decline`, {
      headers: {
        Origin: 'https://evil.example',
      },
    });

    expect(crossSite.status()).toBe(403);
  });

  // The dev server bypasses the limits, so only check that each route answers with its own limit.
  test('rate limits the invite token routes tightly and the logo upload like tRPC', async ({ page, request }) => {
    const { organisation, owner } = await seedScenario();

    const accept = await request.post(`${getAppUrl()}/api/invite/${nanoid(32)}/accept`, {
      headers: WEBAPP_ORIGIN_HEADERS,
    });

    expect(accept.headers()['x-ratelimit-limit']).toBe('10');

    const decline = await request.post(`${getAppUrl()}/api/invite/${nanoid(32)}/decline`, {
      headers: WEBAPP_ORIGIN_HEADERS,
    });

    expect(decline.headers()['x-ratelimit-limit']).toBe('10');

    await apiSignin({ page, email: owner.email, redirectPath: null });

    const logo = await page.context().request.post(`${getAppUrl()}/api/branding/logo/organisation/${organisation.id}`, {
      headers: WEBAPP_ORIGIN_HEADERS,
      multipart: {},
    });

    expect(logo.headers()['x-ratelimit-limit']).toBe('100');
  });
});
