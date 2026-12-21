import { DocumentStatus, OrganisationMemberRole, TeamMemberRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { documentAuditLogs, recipients, teams } from '@graffiti/db/schema';
import { seedBlankDocument } from '@graffiti/db/seed/documents';
import { seedOrganisationMembers } from '@graffiti/db/seed/organisations';
import { seedTeamMember } from '@graffiti/db/seed/teams';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { DOCUMENT_AUDIT_LOG_TYPE } from '@graffiti/lib/types/document-audit-logs';
import { eq } from 'drizzle-orm';
import { customAlphabet } from 'nanoid';
import { getAppUrl } from '../../fixtures/app-url';
import { createTeam } from '../../fixtures/teams';
import type { APIRequestContext, Page } from '../../fixtures/test';
import { expect, test } from '../../fixtures/test';

import { apiSignin, WEBAPP_ORIGIN_HEADERS } from '../../fixtures/authentication';
import { callFate } from '../../fixtures/fate';
import type { FateResult } from '../../fixtures/fate';
import { parseJsonText } from '../../fixtures/json';

const WEBAPP_BASE_URL = getAppUrl();

const nanoid = customAlphabet('1234567890abcdef', 10);

test.describe.configure({
  mode: 'parallel',
});

const seedScenario = async () => {
  const suffix = nanoid();

  const { user: owner, organisation, team: siblingTeam } = await seedUser();

  const targetTeamUrl = `analytics-target-${suffix}`;

  await createTeam({
    userId: owner.id,
    teamName: `Analytics Target Team ${suffix}`,
    teamUrl: targetTeamUrl,
    organisationId: organisation.id,
    // Keeps plain organisation members out of the target team.
    inheritMembers: false,
  });

  const targetTeam = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.url, targetTeamUrl),
    }),
    'target team',
  );

  const targetManagerName = `Analytics Target Manager ${suffix}`;

  const targetManager = await seedTeamMember({
    teamId: targetTeam.id,
    name: targetManagerName,
    role: TeamMemberRole.MANAGER,
  });

  const targetMember = await seedTeamMember({ teamId: targetTeam.id, role: TeamMemberRole.MEMBER });

  const siblingTeamAdmin = await seedTeamMember({ teamId: siblingTeam.id, role: TeamMemberRole.ADMIN });

  const [organisationMember, organisationManager] = await seedOrganisationMembers({
    organisationId: organisation.id,
    members: [
      { organisationRole: OrganisationMemberRole.MEMBER },
      { organisationRole: OrganisationMemberRole.MANAGER },
    ],
  });

  const { user: outsider, team: outsiderTeam, organisation: outsiderOrganisation } = await seedUser();
  const { user: recipient } = await seedUser();

  const document = await seedBlankDocument(targetManager, targetTeam.id, {
    createDocumentOptions: {
      title: `Analytics Target Document ${suffix}`,
      status: DocumentStatus.PENDING,
    },
  });

  await db.insert(documentAuditLogs).values({
    envelopeId: document.id,
    type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENT,
    createdAt: new Date(),
    data: {},
  });

  await db.insert(recipients).values({
    envelopeId: document.id,
    email: recipient.email,
    name: 'Analytics Recipient',
    token: nanoid(),
    signingOrder: 1,
  });

  const markers = {
    teamName: targetTeam.name,
    managerName: targetManagerName,
    managerEmail: targetManager.email,
  };

  return {
    owner,
    organisation,
    targetTeam,
    targetManager,
    targetMember,
    siblingTeamAdmin,
    organisationMember,
    organisationManager,
    outsider,
    outsiderTeam,
    outsiderOrganisation,
    recipient,
    markers: Object.values(markers),
    namedMarkers: markers,
  };
};

type Scenario = Awaited<ReturnType<typeof seedScenario>>;

type DeniedCaller = {
  name: string;
  caller: (scenario: Scenario) => { email: string };
};

const TEAM_DENIED_CALLERS: Array<DeniedCaller> = [
  { name: 'a user from another organisation', caller: (s) => s.outsider },
  { name: 'a recipient of a team document who is not a member', caller: (s) => s.recipient },
  { name: 'an organisation member who is not in the team', caller: (s) => s.organisationMember },
  { name: 'an admin of a sibling team', caller: (s) => s.siblingTeamAdmin },
  { name: 'a team member below manager', caller: (s) => s.targetMember },
];

const ORGANISATION_DENIED_CALLERS: Array<DeniedCaller> = [
  { name: 'a user from another organisation', caller: (s) => s.outsider },
  { name: 'a recipient of an organisation document', caller: (s) => s.recipient },
  { name: 'an organisation member', caller: (s) => s.organisationMember },
  { name: 'an organisation manager', caller: (s) => s.organisationManager },
  { name: 'a team admin who is an organisation member', caller: (s) => s.siblingTeamAdmin },
  { name: 'a team manager who is an organisation member', caller: (s) => s.targetManager },
];

test.describe('Team Analytics API - Adversarial: Access', () => {
  test('should reject unauthenticated requests', async ({ request }) => {
    const { targetTeam, markers } = await seedScenario();

    const result = await queryTeamAnalytics(request, { teamId: targetTeam.id });

    expect(result.ok).toBe(false);
    expectNoMarkers(JSON.stringify(result), markers);
  });

  for (const { name, caller } of TEAM_DENIED_CALLERS) {
    test(`should reject ${name}`, async ({ page }) => {
      const scenario = await seedScenario();

      await apiSignin({ page, email: caller(scenario).email, redirectPath: null });

      const result = await queryTeamAnalytics(page, { teamId: scenario.targetTeam.id });

      expectTeamAnalyticsDenied(result, scenario.markers);
    });
  }

  test('should allow team admins and managers (control)', async ({ page }) => {
    const { owner, targetManager, organisationManager, targetTeam, namedMarkers } = await seedScenario();

    for (const caller of [owner, targetManager, organisationManager]) {
      await apiSignin({ page, email: caller.email, redirectPath: null });

      const result = await queryTeamAnalytics(page, { teamId: targetTeam.id });

      expect(result.ok && result.data !== null).toBe(true);

      const body = JSON.stringify(result);

      expect(body).toContain(namedMarkers.managerName);
      expect(body).toContain(namedMarkers.managerEmail);
    }
  });
});

test.describe('Team Analytics API - Adversarial: Tampering', () => {
  test('should ignore identity fields injected into the args', async ({ page }) => {
    const { owner, outsider, targetTeam, markers } = await seedScenario();

    await apiSignin({ page, email: outsider.email, redirectPath: null });

    const result = await queryTeamAnalytics(page, {
      teamId: targetTeam.id,
      userId: owner.id,
      userEmail: owner.email,
    });

    expectTeamAnalyticsDenied(result, markers);
  });

  test('should answer nothing for the target team when batched with an allowed read', async ({ page }) => {
    const { outsider, outsiderTeam, targetTeam, markers } = await seedScenario();

    await apiSignin({ page, email: outsider.email, redirectPath: null });

    const response = await page.context().request.post(`${WEBAPP_BASE_URL}/fate`, {
      headers: {
        ...WEBAPP_ORIGIN_HEADERS,
        'content-type': 'application/json',
      },
      data: JSON.stringify({
        version: 4,
        operations: [outsiderTeam.id, targetTeam.id].map((teamId, index) => ({
          id: String(index),
          ...teamAnalyticsOperation({ teamId }),
        })),
      }),
    });

    const body = await response.text();
    const { results } = parseJsonText<{ results: Array<FateResult> }>(body);

    expect(results).toMatchObject([
      {
        ok: true,
      },
      {
        ok: true,
        data: null,
      },
    ]);
    expect(results[0]).not.toMatchObject({
      data: null,
    });
    expectNoMarkers(body, markers);
  });

  test('should not reveal whether a team exists', async ({ page }) => {
    const { outsider, targetTeam } = await seedScenario();

    await apiSignin({ page, email: outsider.email, redirectPath: null });

    const existing = await queryTeamAnalytics(page, { teamId: targetTeam.id });
    const missing = await queryTeamAnalytics(page, { teamId: 2_147_483_647 });

    expect(existing).toEqual(missing);
  });
});

test.describe('Organisation Analytics API - Adversarial: Access', () => {
  test('should reject unauthenticated requests', async ({ request }) => {
    const { organisation, markers } = await seedScenario();

    const result = await queryOrganisationAnalytics(request, { organisationId: organisation.id });

    expect(result.ok).toBe(false);
    expectNoMarkers(JSON.stringify(result), markers);
  });

  for (const { name, caller } of ORGANISATION_DENIED_CALLERS) {
    test(`should reject ${name}`, async ({ page }) => {
      const scenario = await seedScenario();

      await apiSignin({ page, email: caller(scenario).email, redirectPath: null });

      const result = await queryOrganisationAnalytics(page, { organisationId: scenario.organisation.id });

      expectOrganisationAnalyticsDenied(result, scenario.markers);
    });
  }

  test('should allow organisation admins (control)', async ({ page }) => {
    const { owner, organisation, namedMarkers } = await seedScenario();

    await apiSignin({ page, email: owner.email, redirectPath: null });

    const result = await queryOrganisationAnalytics(page, { organisationId: organisation.id });

    expect(result.ok && result.data !== null).toBe(true);
    expect(JSON.stringify(result)).toContain(namedMarkers.teamName);
  });
});

test.describe('Organisation Analytics API - Adversarial: Tampering', () => {
  test('should ignore identity fields injected into the args', async ({ page }) => {
    const { owner, outsider, organisation, markers } = await seedScenario();

    await apiSignin({ page, email: outsider.email, redirectPath: null });

    const result = await queryOrganisationAnalytics(page, {
      organisationId: organisation.id,
      userId: owner.id,
      userEmail: owner.email,
    });

    expectOrganisationAnalyticsDenied(result, markers);
  });

  test('should answer nothing for the target organisation when batched with an allowed read', async ({ page }) => {
    const { outsider, outsiderOrganisation, organisation, markers } = await seedScenario();

    await apiSignin({ page, email: outsider.email, redirectPath: null });

    const response = await page.context().request.post(`${WEBAPP_BASE_URL}/fate`, {
      headers: {
        ...WEBAPP_ORIGIN_HEADERS,
        'content-type': 'application/json',
      },
      data: JSON.stringify({
        version: 4,
        operations: [outsiderOrganisation.id, organisation.id].map((organisationId, index) => ({
          id: String(index),
          ...organisationAnalyticsOperation({ organisationId }),
        })),
      }),
    });

    const body = await response.text();
    const { results } = parseJsonText<{ results: Array<FateResult> }>(body);

    expect(results).toHaveLength(2);
    expect(results[0].ok && results[0].data !== null).toBe(true);
    expectOrganisationAnalyticsDenied(results[1], markers);
    expectNoMarkers(body, markers);
  });

  test('should not reveal whether an organisation exists', async ({ page }) => {
    const { outsider, organisation } = await seedScenario();

    await apiSignin({ page, email: outsider.email, redirectPath: null });

    const existing = await queryOrganisationAnalytics(page, { organisationId: organisation.id });
    const missing = await queryOrganisationAnalytics(page, { organisationId: `org_does_not_exist_${nanoid()}` });

    expect(existing).toEqual(missing);
  });
});

const DEFAULT_ANALYTICS_INPUT = { range: '30d', timezone: 'UTC' };

const expectNoMarkers = (body: string, markers: Array<string>) => {
  for (const marker of markers) {
    expect(body).not.toContain(marker);
  }
};

const TEAM_ANALYTICS_SELECT = ['id', 'overview', 'documentsOverTime', 'statusBreakdown', 'memberActivity'];

const teamAnalyticsOperation = (args: Record<string, unknown>) => ({
  kind: 'query' as const,
  name: 'teamAnalytics',
  args: {
    ...DEFAULT_ANALYTICS_INPUT,
    ...args,
  },
  select: TEAM_ANALYTICS_SELECT,
});

const queryTeamAnalytics = async (api: APIRequestContext | Page, args: Record<string, unknown>) =>
  await callFate(api, teamAnalyticsOperation(args));

// A signed-in caller who may not see the team reads a missing record, the same answer as for a team that does not exist.
const expectTeamAnalyticsDenied = (result: FateResult, markers: Array<string>) => {
  expect(result.ok ? result.data : null).toBeNull();

  expectNoMarkers(JSON.stringify(result), markers);
};

const ORGANISATION_ANALYTICS_SELECT = ['id', 'overview', 'documentsOverTime', 'statusBreakdown', 'teamActivity'];

const organisationAnalyticsOperation = (args: Record<string, unknown>) => ({
  kind: 'query' as const,
  name: 'organisationAnalytics',
  args: {
    ...DEFAULT_ANALYTICS_INPUT,
    ...args,
  },
  select: ORGANISATION_ANALYTICS_SELECT,
});

const queryOrganisationAnalytics = async (api: APIRequestContext | Page, args: Record<string, unknown>) =>
  await callFate(api, organisationAnalyticsOperation(args));

// Organisation analytics refuse a caller who is not an organisation admin, or read nothing for them.
const expectOrganisationAnalyticsDenied = (result: FateResult, markers: Array<string>) => {
  expect(result.ok && result.data !== null).toBe(false);

  expectNoMarkers(JSON.stringify(result), markers);
};
