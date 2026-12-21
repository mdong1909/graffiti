import { setTimeout } from 'node:timers/promises';
import { DocumentSigningOrder, FieldType, SendStatus, TeamMemberRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import {
  adminRuleMatches,
  adminRules,
  adminTags,
  documentAuditLogs,
  documentMetas,
  envelopes,
  fields,
  organisations,
  recipients,
  teams,
  users,
} from '@graffiti/db/schema';
import { seedDraftDocument, seedPendingDocument } from '@graffiti/db/seed/documents';
import { seedTeamMember } from '@graffiti/db/seed/teams';
import { seedTestEmail, seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import type { User } from '@graffiti/db/types';
import { ADMIN_RULE_MATCH_RETENTION_DAYS } from '@graffiti/lib/constants/admin-rules';
import { DEFAULT_ENVELOPE_REMINDER_SETTINGS } from '@graffiti/lib/constants/envelope-reminder';
import { AppError } from '@graffiti/lib/errors/app-error';
import type {
  TAdminRuleAction,
  TAdminRuleCondition,
  TAdminRuleConditionGroup,
  TAdminRuleConditionNode,
  TAdminRuleDefinition,
  TAdminRuleMode,
  TAdminRuleTrigger,
} from '@graffiti/lib/types/admin-rules';
import { DOCUMENT_AUDIT_LOG_TYPE } from '@graffiti/lib/types/document-audit-logs';
import { DEFAULT_DOCUMENT_EMAIL_SETTINGS } from '@graffiti/lib/types/document-email';
import { FIELD_SIGNATURE_META_DEFAULT_VALUES } from '@graffiti/lib/types/field-meta';
import { alphaid, generateDatabaseId, nanoid } from '@graffiti/lib/universal/id';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { expect, test } from '../../fixtures/test';
import type { Page } from '../../fixtures/test';

import { apiSignInAs } from '../../fixtures/api-seeds';
import { apiSignin, WEBAPP_ORIGIN_HEADERS } from '../../fixtures/authentication';
import { expectDevInboxMessageCount, waitForDevInboxMessage } from '../../fixtures/dev-inbox';
import { triggerScheduled } from '../../fixtures/dev-server';
import { callFate } from '../../fixtures/fate';
import type { FateResult } from '../../fixtures/fate';
import { readJson } from '../../fixtures/json';
import { signSignaturePad } from '../../fixtures/signature';
import { callTrpcOrThrow, completeAsRecipient, mutateTrpc, newAdminApi, rejectAsRecipient } from '../../fixtures/trpc';

test.describe.configure({ mode: 'parallel' });

const ruleIdsToCleanup: Array<string> = [];

test.afterEach(async () => {
  if (ruleIdsToCleanup.length > 0) {
    await db.delete(adminRules).where(inArray(adminRules.id, ruleIdsToCleanup));
    ruleIdsToCleanup.length = 0;
  }
});

type SeedRuleOptions = {
  trigger: TAdminRuleTrigger;
  mode?: TAdminRuleMode;
  stopOnMatch?: boolean;
  definition: TAdminRuleDefinition;
  exemptOrganisationIds?: Array<string>;
};

// Every seeded rule is scoped to the test's own user so parallel tests cannot affect each other.
const seedRule = async ({
  trigger,
  mode = 'ENFORCE',
  stopOnMatch = true,
  definition,
  exemptOrganisationIds = [],
}: SeedRuleOptions) => {
  const lastRule = await db.query.adminRules.findFirst({
    columns: {
      priority: true,
    },
    orderBy: desc(adminRules.priority),
  });

  const rule = assertFound(
    (
      await db
        .insert(adminRules)
        .values({
          id: generateDatabaseId('admin_rule'),
          name: `Engine test ${nanoid()}`,
          trigger,
          mode,
          stopOnMatch,
          priority: (lastRule?.priority ?? -1) + 1,
          definition,
          exemptOrganisationIds,
        })
        .returning()
    )[0],
    'adminRule',
  );

  ruleIdsToCleanup.push(rule.id);

  return rule;
};

type BuildDefinitionOptions = {
  conditions: Array<Omit<TAdminRuleCondition, 'type'> | TAdminRuleConditionGroup>;
  actions: Array<TAdminRuleAction>;
};

// The top-level conditions must all match. Pass a group to nest conditions.
const buildDefinition = ({ conditions, actions }: BuildDefinitionOptions): TAdminRuleDefinition => ({
  when: {
    type: 'group',
    match: 'all',
    children: conditions.map((condition): TAdminRuleConditionNode =>
      'type' in condition ? condition : { type: 'condition', ...condition },
    ),
  },
  actions,
});

const updateProfileName = async (page: Page, name: string) => {
  await page.getByLabel('Full Name').fill(name);
  await signSignaturePad(page);
  await page.getByRole('button', { name: 'Update profile' }).click();
};

type WaitForRecipientJobOptions = {
  jobId: string;
  recipientId: number;
};

type WaitForEnvelopeJobOptions = {
  jobId: string;
  envelopeId: string;
};

// Jobs run in Workflows and leave no row behind, so there is nothing to poll. P2-M replaces this with
// a signal from the effect each test checks next.
const JOB_SETTLE_MS = 5000;

const waitForRecipientJob = async (_options: WaitForRecipientJobOptions) => {
  await setTimeout(JOB_SETTLE_MS);
};

const waitForEnvelopeJob = async (_options: WaitForEnvelopeJobOptions) => {
  await setTimeout(JOB_SETTLE_MS);
};

const countRuleMatches = async (ruleId: string) =>
  await db.$count(adminRuleMatches, eq(adminRuleMatches.ruleId, ruleId));

type SendTestDocumentOptions = {
  user: User;
  teamId: number;
};

type SendDocumentOptions = {
  envelopeId: string;
  user: User;
  teamId: number;
  sendEmail?: boolean;
};

// Sends through the app as `user`. Without `sendEmail`, nobody is emailed, as a send that turns the
// signing request emails off does.
const sendDocument = async ({ envelopeId, user, teamId, sendEmail = true }: SendDocumentOptions) => {
  if (!sendEmail) {
    const envelope = assertFound(
      await db.query.envelopes.findFirst({
        where: eq(envelopes.id, envelopeId),
        columns: {
          documentMetaId: true,
        },
      }),
      'envelope',
    );

    await db
      .update(documentMetas)
      .set({
        emailSettings: {
          ...DEFAULT_DOCUMENT_EMAIL_SETTINGS,
          recipientSigningRequest: false,
        },
      })
      .where(eq(documentMetas.id, envelope.documentMetaId));
  }

  const api = await apiSignInAs(user, { id: teamId });

  try {
    await mutateTrpc(api, 'envelope.distribute', { envelopeId });
  } finally {
    await api.dispose();
  }
};

// Sends a new document without emailing anyone, and returns the error when a rule blocks it.
const sendTestDocument = async ({ user, teamId }: SendTestDocumentOptions) => {
  const document = await seedDraftDocument(user, teamId, ['recipient@example.com']);

  // The seeded fields are name fields, and a signer needs a signature field before sending.
  await db
    .update(fields)
    .set({
      type: FieldType.SIGNATURE,
      fieldMeta: FIELD_SIGNATURE_META_DEFAULT_VALUES,
    })
    .where(eq(fields.envelopeId, document.id));

  return await sendDocument({ envelopeId: document.id, user, teamId, sendEmail: false })
    .then(() => null)
    .catch((error: unknown) => AppError.parseError(error));
};

// Runs the reminder sweep, as the schedule does every 15 minutes, and waits until the recipient's
// reminder has been claimed.
const triggerSigningReminder = async (recipientId: number) => {
  await db
    .update(recipients)
    .set({
      nextReminderAt: new Date(Date.now() - 60_000),
    })
    .where(eq(recipients.id, recipientId));

  await triggerScheduled({ cron: '*/15 * * * *' });

  await expect
    .poll(
      async () => {
        const recipient = assertFound(
          await db.query.recipients.findFirst({
            where: eq(recipients.id, recipientId),
          }),
          'recipient',
        );

        return recipient.lastReminderSentAt !== null;
      },
      { timeout: 30_000 },
    )
    .toBe(true);
};

type SeedSequentialDocumentOptions = {
  user: User;
  teamId: number;
};

// A pending document with two signers in order, where only the first has been sent it.
const seedSequentialDocument = async ({ user, teamId }: SeedSequentialDocumentOptions) => {
  const document = await seedPendingDocument(user, teamId, ['first@example.com', 'second@example.com']);
  const [first, second] = [...document.recipients].sort((a, b) => a.id - b.id);

  await db
    .update(documentMetas)
    .set({
      signingOrder: DocumentSigningOrder.SEQUENTIAL,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  await db
    .update(recipients)
    .set({
      signingOrder: 1,
    })
    .where(eq(recipients.id, first.id));

  // The second step hasn't started yet.
  await db
    .update(recipients)
    .set({
      signingOrder: 2,
      sendStatus: SendStatus.NOT_SENT,
    })
    .where(eq(recipients.id, second.id));

  return { document, first, second };
};

type SeedDisableEmailsRuleOptions = {
  user: User;
  emailType: string;
};

// Turns off the sender's organisation emails when one type of email is about to go out, without a block.
const seedDisableEmailsRule = async ({ user, emailType }: SeedDisableEmailsRuleOptions) =>
  await seedRule({
    trigger: 'EMAIL_SENT',
    definition: buildDefinition({
      conditions: [
        { field: 'sender.email', operator: 'equals', value: user.email },
        { field: 'email.type', operator: 'is', value: emailType },
      ],
      actions: [{ type: 'disable_emails', params: {} }],
    }),
  });

type CountSentEmailsOptions = {
  envelopeId: string;
  recipientId?: number;
};

// Each email sent for a document gets an audit log entry.
const countSentEmails = async ({ envelopeId, recipientId }: CountSentEmailsOptions) =>
  await db.$count(
    documentAuditLogs,
    and(
      eq(documentAuditLogs.envelopeId, envelopeId),
      eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT),
      recipientId !== undefined ? sql`${documentAuditLogs.data}->>'recipientId' = ${String(recipientId)}` : undefined,
    ),
  );

type ResendDocumentInAppOptions = {
  page: Page;
  teamId: number;
  envelopeId: string;
  recipientIds: Array<number>;
};

// Resends through the app: `resendDocument` renders emails with translated messages, which can't be
// loaded in this test process.
const resendDocumentInApp = async ({ page, teamId, envelopeId, recipientIds }: ResendDocumentInAppOptions) =>
  await page.request.post('/api/trpc/envelope.redistribute', {
    headers: {
      ...WEBAPP_ORIGIN_HEADERS,
      'x-team-id': String(teamId),
    },
    data: {
      json: {
        envelopeId,
        recipients: recipientIds,
      },
    },
  });

type PostTrpcOptions = {
  page: Page;
  path: string;
  json: unknown;
};

// Team and organisation name rules run in the tRPC routes, so these tests call them through the server.
const postTrpc = async ({ page, path, json }: PostTrpcOptions) =>
  await page.request.post(`/api/trpc/${path}`, {
    headers: WEBAPP_ORIGIN_HEADERS,
    data: {
      json,
    },
  });

const getFateErrorCode = (result: FateResult) =>
  result.ok ? undefined : AppError.parseFromJSON(result.error.issues?.appError)?.code;

const getTrpcErrorCode = async (response: Awaited<ReturnType<typeof postTrpc>>) => {
  const { error } = await readJson<{ error?: { json: { data: { code: string } } } }>(response);

  return error?.json.data.code;
};

test('[ADMIN][RULES][ENGINE]: an enforced rule blocks a name change and records the match', async ({ page }) => {
  const { user } = await seedUser();

  const rule = await seedRule({
    trigger: 'USER_NAME_CHANGED',
    definition: buildDefinition({
      conditions: [
        { field: 'user.email', operator: 'equals', value: user.email },
        { field: 'user.new_name', operator: 'contains', value: 'SUSPICIOUS' },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  await apiSignin({ page, email: user.email, redirectPath: '/settings/profile' });

  await updateProfileName(page, 'SUSPICIOUS NAME');

  await expect(page.getByText('Profile update blocked', { exact: true })).toBeVisible();

  const unchangedUser = assertFound(
    await db.query.users.findFirst({
      where: eq(users.id, user.id),
    }),
    'user',
  );
  expect(unchangedUser.name).toEqual(user.name);

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.actorUserId).toEqual(user.id);
  expect(match.mode).toEqual('ENFORCE');
  expect(match.eventSnapshot['user.new_name']).toEqual('SUSPICIOUS NAME');
  expect(match.actionsRun).toEqual([{ type: 'block_event', status: 'ran' }]);
});

test('[ADMIN][RULES][ENGINE]: a monitor rule records the match without blocking', async ({ page }) => {
  const { user } = await seedUser();

  const rule = await seedRule({
    trigger: 'USER_NAME_CHANGED',
    mode: 'MONITOR',
    definition: buildDefinition({
      conditions: [{ field: 'user.email', operator: 'equals', value: user.email }],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  await apiSignin({ page, email: user.email, redirectPath: '/settings/profile' });

  await updateProfileName(page, 'Monitored Name');

  await expect(page.getByText('Profile updated', { exact: true })).toBeVisible();

  const updatedUser = assertFound(
    await db.query.users.findFirst({
      where: eq(users.id, user.id),
    }),
    'user',
  );
  expect(updatedUser.name).toEqual('Monitored Name');

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.mode).toEqual('MONITOR');
  expect(match.actionsRun).toEqual([{ type: 'block_event', status: 'would_run' }]);
});

test('[ADMIN][RULES][ENGINE]: a sign-up runs sign-up rules, but never name rules, against the new account', async ({
  request,
}) => {
  const email = seedTestEmail();

  const rule = await seedRule({
    trigger: 'USER_SIGNED_UP',
    definition: buildDefinition({
      conditions: [{ field: 'user.email', operator: 'equals', value: email }],
      actions: [{ type: 'flag_account_for_review', params: { reason: 'New account' } }],
    }),
  });

  // The system names the personal organisation and team itself. A failed team creation is swallowed
  // at sign-up, so a name rule running here would silently leave the user without a team.
  const teamNameRule = await seedRule({
    trigger: 'TEAM_NAME_CHANGED',
    definition: buildDefinition({
      conditions: [
        { field: 'user.email', operator: 'equals', value: email },
        { field: 'team.new_name', operator: 'equals', value: 'Personal Team' },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  const organisationNameRule = await seedRule({
    trigger: 'ORGANISATION_NAME_CHANGED',
    definition: buildDefinition({
      conditions: [
        { field: 'user.email', operator: 'equals', value: email },
        { field: 'organisation.new_name', operator: 'equals', value: 'Personal Organisation' },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  // The endpoint the sign-up form posts to.
  const response = await request.post('/api/auth/sign-up/email', {
    headers: WEBAPP_ORIGIN_HEADERS,
    data: {
      name: 'New User',
      email,
      password: 'Password123#',
    },
  });

  expect(response.status()).toBe(200);

  const user = assertFound(
    await db.query.users.findFirst({
      where: eq(users.email, email),
    }),
    'user',
  );

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.actorUserId).toEqual(user.id);
  expect(match.eventSnapshot['user.signup_method']).toEqual('PASSWORD');
  expect(match.actionsRun).toEqual([{ type: 'flag_account_for_review', status: 'ran' }]);

  const tag = assertFound(
    await db.query.adminTags.findFirst({
      where: eq(adminTags.userId, user.id),
    }),
    'adminTag',
  );

  expect(tag).toMatchObject({
    type: 'flagged_for_review',
    description: 'New account',
    adminRuleId: rule.id,
  });

  const ownedOrganisations = await db.query.organisations.findMany({
    where: eq(organisations.ownerUserId, user.id),
    columns: {
      name: true,
    },
    with: {
      teams: {
        columns: {
          name: true,
        },
      },
    },
  });

  expect(ownedOrganisations).toEqual([
    {
      name: 'Personal Organisation',
      teams: [{ name: 'Personal Team' }],
    },
  ]);
  expect(await countRuleMatches(teamNameRule.id)).toEqual(0);
  expect(await countRuleMatches(organisationNameRule.id)).toEqual(0);
});

test('[ADMIN][RULES][ENGINE]: a DOCUMENT_SENT rule blocks sending', async () => {
  const { user, team } = await seedUser();

  const document = await seedDraftDocument(user, team.id, ['recipient@example.com']);

  // Signers need a signature field before a document can be sent.
  await db
    .update(fields)
    .set({
      type: FieldType.SIGNATURE,
      fieldMeta: FIELD_SIGNATURE_META_DEFAULT_VALUES,
    })
    .where(eq(fields.envelopeId, document.id));

  const rule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    definition: buildDefinition({
      conditions: [
        { field: 'sender.email', operator: 'equals', value: user.email },
        { field: 'envelope.recipient_domains', operator: 'contains', value: 'example.com' },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  const error = await sendDocument({ envelopeId: document.id, user, teamId: team.id }).catch((error_: unknown) =>
    AppError.parseError(error_),
  );

  expect(error).toBeInstanceOf(AppError);
  expect(error).toMatchObject({ code: 'ADMIN_RULE_BLOCKED' });

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
    }),
    'envelope',
  );
  expect(envelope.status).toEqual('DRAFT');

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );
  expect(match.envelopeId).toEqual(document.id);
  expect(match.organisationId).toEqual(team.organisationId);
  expect(match.eventSnapshot['envelope.recipient_count']).toEqual(1);
});

test('[ADMIN][RULES][ENGINE]: a rule on team.name and organisation.name blocks sends from that team only', async () => {
  const { user, team } = await seedUser();
  const { user: otherUser, team: otherTeam } = await seedUser();

  const teamName = `PayPal Support ${nanoid()}`;
  const organisationName = `PayPal Inc ${nanoid()}`;

  await db
    .update(teams)
    .set({
      name: teamName,
    })
    .where(eq(teams.id, team.id));

  await db
    .update(organisations)
    .set({
      name: organisationName,
    })
    .where(eq(organisations.id, team.organisationId));

  // String operators ignore case, so the rule matches however the names are capitalised.
  const rule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    definition: buildDefinition({
      conditions: [
        { field: 'team.name', operator: 'equals', value: teamName.toLowerCase() },
        { field: 'organisation.name', operator: 'equals', value: organisationName.toLowerCase() },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  const blockedError = await sendTestDocument({ user, teamId: team.id });

  expect(blockedError).toMatchObject({ code: 'ADMIN_RULE_BLOCKED' });

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );
  expect(match.eventSnapshot['team.name']).toEqual(teamName);
  expect(match.eventSnapshot['organisation.name']).toEqual(organisationName);

  const allowedError = await sendTestDocument({ user: otherUser, teamId: otherTeam.id });

  expect(allowedError).toBeNull();
  expect(await countRuleMatches(rule.id)).toEqual(1);
});

test('[ADMIN][RULES][ENGINE]: a TEAM_NAME_CHANGED rule blocks creating and renaming a team to a matching name', async ({
  page,
}) => {
  const { user, organisation, team } = await seedUser();

  const blockedName = `PayPal Support ${nanoid()}`;

  const rule = await seedRule({
    trigger: 'TEAM_NAME_CHANGED',
    definition: buildDefinition({
      conditions: [
        { field: 'user.email', operator: 'equals', value: user.email },
        { field: 'team.new_name', operator: 'equals', value: blockedName },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  await apiSignin({ page, email: user.email });

  const { team: otherTeam } = await seedUser();

  const takenUrlCreate = await postTrpc({
    page,
    path: 'team.create',
    json: {
      organisationId: organisation.id,
      teamName: blockedName,
      teamUrl: otherTeam.url,
      inheritMembers: true,
    },
  });

  const takenUrlRename = await postTrpc({
    page,
    path: 'team.update',
    json: {
      teamId: team.id,
      data: {
        name: blockedName,
        url: otherTeam.url,
      },
    },
  });

  // A taken URL fails the request before the rules run, so nothing is recorded against the user.
  expect(await getTrpcErrorCode(takenUrlCreate)).toEqual('ALREADY_EXISTS');
  expect(await getTrpcErrorCode(takenUrlRename)).toEqual('ALREADY_EXISTS');
  expect(await countRuleMatches(rule.id)).toEqual(0);

  const blockedUrl = alphaid();

  const blockedCreate = await postTrpc({
    page,
    path: 'team.create',
    json: {
      organisationId: organisation.id,
      teamName: blockedName,
      teamUrl: blockedUrl,
      inheritMembers: true,
    },
  });

  expect(await getTrpcErrorCode(blockedCreate)).toEqual('ADMIN_RULE_BLOCKED');
  expect(await db.$count(teams, eq(teams.url, blockedUrl))).toEqual(0);

  const blockedRename = await postTrpc({
    page,
    path: 'team.update',
    json: {
      teamId: team.id,
      data: {
        name: blockedName,
      },
    },
  });

  expect(await getTrpcErrorCode(blockedRename)).toEqual('ADMIN_RULE_BLOCKED');

  const unchangedTeam = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, team.id),
    }),
    'team',
  );
  expect(unchangedTeam.name).toEqual(team.name);

  // A name-only rename sends no URL, which must not be read as clashing with every other team's.
  const allowedName = `Legal ${nanoid()}`;

  const allowedRename = await postTrpc({
    page,
    path: 'team.update',
    json: {
      teamId: team.id,
      data: {
        name: allowedName,
      },
    },
  });

  expect(allowedRename.ok()).toBe(true);

  const renamedTeam = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, team.id),
    }),
    'team',
  );
  expect(renamedTeam.name).toEqual(allowedName);

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: and(
        eq(adminRuleMatches.ruleId, rule.id),
        sql`${adminRuleMatches.eventSnapshot}->'team.is_new' = 'true'::jsonb`,
      ),
    }),
    'adminRuleMatch',
  );
  expect(match.actorUserId).toEqual(user.id);
  expect(match.organisationId).toEqual(organisation.id);
  expect(match.eventSnapshot['team.url']).toEqual(blockedUrl);

  const allowedUrl = alphaid();

  const allowedCreate = await postTrpc({
    page,
    path: 'team.create',
    json: {
      organisationId: organisation.id,
      teamName: 'Legal',
      teamUrl: allowedUrl,
      inheritMembers: true,
    },
  });

  expect(allowedCreate.ok()).toBe(true);
  expect(await db.$count(teams, eq(teams.url, allowedUrl))).toEqual(1);
  expect(await countRuleMatches(rule.id)).toEqual(2);
});

test('[ADMIN][RULES][ENGINE]: an ORGANISATION_NAME_CHANGED rule blocks creating and renaming an organisation to a matching name', async ({
  page,
}) => {
  const { user, organisation } = await seedUser();

  const blockedName = `PayPal Support ${nanoid()}`;
  const allowedName = `Acme ${nanoid()}`;

  const rule = await seedRule({
    trigger: 'ORGANISATION_NAME_CHANGED',
    definition: buildDefinition({
      conditions: [
        { field: 'user.email', operator: 'equals', value: user.email },
        { field: 'organisation.new_name', operator: 'equals', value: blockedName },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  await apiSignin({ page, email: user.email });

  const { organisation: otherOrganisation } = await seedUser();

  const takenUrlRename = await callFate(page, {
    kind: 'mutation',
    name: 'organisation.update',
    input: {
      organisationId: organisation.id,
      data: {
        name: blockedName,
        url: otherOrganisation.url,
      },
    },
    select: ['id'],
  });

  // A taken URL fails the request before the rules run, so nothing is recorded against the user.
  expect(getFateErrorCode(takenUrlRename)).toEqual('ALREADY_EXISTS');
  expect(await countRuleMatches(rule.id)).toEqual(0);

  const blockedCreate = await callFate(page, {
    kind: 'mutation',
    name: 'organisation.create',
    input: {
      name: blockedName,
    },
    select: ['id'],
  });

  expect(getFateErrorCode(blockedCreate)).toEqual('ADMIN_RULE_BLOCKED');

  const blockedRename = await callFate(page, {
    kind: 'mutation',
    name: 'organisation.update',
    input: {
      organisationId: organisation.id,
      data: {
        name: blockedName,
        url: organisation.url,
      },
    },
    select: ['id'],
  });

  expect(getFateErrorCode(blockedRename)).toEqual('ADMIN_RULE_BLOCKED');
  expect(await db.$count(organisations, eq(organisations.name, blockedName))).toEqual(0);

  const allowedCreate = await callFate(page, {
    kind: 'mutation',
    name: 'organisation.create',
    input: {
      name: allowedName,
    },
    select: ['id'],
  });

  expect(allowedCreate.ok).toBe(true);
  expect(
    await db.$count(organisations, and(eq(organisations.ownerUserId, user.id), eq(organisations.name, allowedName))),
  ).toEqual(1);

  const matches = await db.query.adminRuleMatches.findMany({
    where: eq(adminRuleMatches.ruleId, rule.id),
    orderBy: asc(adminRuleMatches.createdAt),
  });

  // A new organisation has no id yet, so only the rename is attached to one.
  expect(matches.map((match) => match.organisationId)).toEqual([null, organisation.id]);
});

test('[ADMIN][RULES][ENGINE]: a site admin creating or renaming an organisation never triggers ORGANISATION_NAME_CHANGED rules', async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner } = await seedUser();

  // Scoped by a unique name rather than an email, so it matches whoever the route would treat as the actor.
  const blockedToken = `PayPal Support ${nanoid()}`;

  const rule = await seedRule({
    trigger: 'ORGANISATION_NAME_CHANGED',
    definition: buildDefinition({
      conditions: [{ field: 'organisation.new_name', operator: 'contains', value: blockedToken }],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  await apiSignin({ page, email: adminUser.email });

  const createResponse = await postTrpc({
    page,
    path: 'admin.organisation.create',
    json: {
      ownerUserId: owner.id,
      data: {
        name: `${blockedToken} Created`,
      },
    },
  });

  expect(createResponse.ok()).toBe(true);

  const { result } = await createResponse.json();
  const { organisationId } = result.data.json;

  const renameResponse = await postTrpc({
    page,
    path: 'admin.organisation.update',
    json: {
      organisationId,
      data: {
        name: `${blockedToken} Renamed`,
      },
    },
  });

  expect(renameResponse.ok()).toBe(true);

  const organisation = assertFound(
    await db.query.organisations.findFirst({
      where: eq(organisations.id, organisationId),
    }),
    'organisation',
  );

  expect(organisation.name).toEqual(`${blockedToken} Renamed`);
  expect(await countRuleMatches(rule.id)).toEqual(0);
});

test('[ADMIN][RULES][ENGINE]: a team member who cannot rename the team never triggers TEAM_NAME_CHANGED rules', async ({
  page,
}) => {
  const { team } = await seedUser();
  const member = await seedTeamMember({
    teamId: team.id,
    role: TeamMemberRole.MEMBER,
  });

  const blockedName = `PayPal Support ${nanoid()}`;

  const rule = await seedRule({
    trigger: 'TEAM_NAME_CHANGED',
    definition: buildDefinition({
      conditions: [{ field: 'team.new_name', operator: 'equals', value: blockedName }],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  await apiSignin({ page, email: member.email });

  const response = await postTrpc({
    page,
    path: 'team.update',
    json: {
      teamId: team.id,
      data: {
        name: blockedName,
      },
    },
  });

  expect(response.ok()).toBe(false);
  expect(await getTrpcErrorCode(response)).not.toEqual('ADMIN_RULE_BLOCKED');
  expect(await countRuleMatches(rule.id)).toEqual(0);
});

test('[ADMIN][RULES][ENGINE]: nested condition groups are evaluated like a boolean expression', async () => {
  const { user, team } = await seedUser();

  const document = await seedDraftDocument(user, team.id, ['recipient@example.com']);

  await db
    .update(fields)
    .set({
      type: FieldType.SIGNATURE,
      fieldMeta: FIELD_SIGNATURE_META_DEFAULT_VALUES,
    })
    .where(eq(fields.envelopeId, document.id));

  // sender.email equals <user> AND (envelope.title contains "never-matches" OR recipient domains contain example.com)
  const rule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    definition: buildDefinition({
      conditions: [
        { field: 'sender.email', operator: 'equals', value: user.email },
        {
          type: 'group',
          match: 'any',
          children: [
            { type: 'condition', field: 'envelope.title', operator: 'contains', value: 'never-matches' },
            { type: 'condition', field: 'envelope.recipient_domains', operator: 'contains', value: 'example.com' },
          ],
        },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  const error = await sendDocument({ envelopeId: document.id, user, teamId: team.id }).catch((error_: unknown) =>
    AppError.parseError(error_),
  );

  expect(error).toMatchObject({ code: 'ADMIN_RULE_BLOCKED' });

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.actionsRun).toEqual([{ type: 'block_event', status: 'ran' }]);
});

test('[ADMIN][RULES][ENGINE]: stopOnMatch prevents lower priority rules from running', async () => {
  const { user, team } = await seedUser();

  const document = await seedDraftDocument(user, team.id, ['recipient@example.com']);

  await db
    .update(fields)
    .set({
      type: FieldType.SIGNATURE,
      fieldMeta: FIELD_SIGNATURE_META_DEFAULT_VALUES,
    })
    .where(eq(fields.envelopeId, document.id));

  const senderCondition = { field: 'sender.email', operator: 'equals', value: user.email } as const;

  const logRule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    definition: buildDefinition({ conditions: [senderCondition], actions: [{ type: 'log_only', params: {} }] }),
  });

  const blockRule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    definition: buildDefinition({ conditions: [senderCondition], actions: [{ type: 'block_event', params: {} }] }),
  });

  await sendDocument({ envelopeId: document.id, user, teamId: team.id, sendEmail: false });

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
    }),
    'envelope',
  );
  expect(envelope.status).toEqual('PENDING');

  const logRuleMatchCount = await db.$count(adminRuleMatches, eq(adminRuleMatches.ruleId, logRule.id));

  const blockRuleMatchCount = await db.$count(adminRuleMatches, eq(adminRuleMatches.ruleId, blockRule.id));

  expect(logRuleMatchCount).toEqual(1);
  expect(blockRuleMatchCount).toEqual(0);
});

test('[ADMIN][RULES][ENGINE]: rules that share a priority run oldest first', async () => {
  const { user, team } = await seedUser();

  const document = await seedDraftDocument(user, team.id, ['recipient@example.com']);

  await db
    .update(fields)
    .set({
      type: FieldType.SIGNATURE,
      fieldMeta: FIELD_SIGNATURE_META_DEFAULT_VALUES,
    })
    .where(eq(fields.envelopeId, document.id));

  const senderCondition = { field: 'sender.email', operator: 'equals', value: user.email } as const;

  const blockRule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    definition: buildDefinition({ conditions: [senderCondition], actions: [{ type: 'block_event', params: {} }] }),
  });

  const logRule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    definition: buildDefinition({ conditions: [senderCondition], actions: [{ type: 'log_only', params: {} }] }),
  });

  // Gives the log rule the block rule's priority and an older creation time. It was created second,
  // so without a tiebreak the database would usually return it second.
  await db
    .update(adminRules)
    .set({
      priority: blockRule.priority,
      createdAt: new Date(blockRule.createdAt.getTime() - 60_000),
    })
    .where(eq(adminRules.id, logRule.id));

  await sendDocument({ envelopeId: document.id, user, teamId: team.id, sendEmail: false });

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
    }),
    'envelope',
  );
  expect(envelope.status).toEqual('PENDING');

  const logRuleMatchCount = await db.$count(adminRuleMatches, eq(adminRuleMatches.ruleId, logRule.id));

  const blockRuleMatchCount = await db.$count(adminRuleMatches, eq(adminRuleMatches.ruleId, blockRule.id));

  expect(logRuleMatchCount).toEqual(1);
  expect(blockRuleMatchCount).toEqual(0);
});

test('[ADMIN][RULES][ENGINE]: a disabled rule never runs', async () => {
  const { user, team } = await seedUser();

  const rule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    mode: 'DISABLED',
    definition: buildDefinition({
      conditions: [{ field: 'sender.email', operator: 'equals', value: user.email }],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  const error = await sendTestDocument({ user, teamId: team.id });

  expect(error).toBeNull();
  expect(await countRuleMatches(rule.id)).toEqual(0);
});

test('[ADMIN][RULES][ENGINE]: with stopOnMatch off, lower priority rules run too', async () => {
  const { user, team } = await seedUser();

  const senderCondition = { field: 'sender.email', operator: 'equals', value: user.email } as const;

  const logRule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    stopOnMatch: false,
    definition: buildDefinition({ conditions: [senderCondition], actions: [{ type: 'log_only', params: {} }] }),
  });

  const blockRule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    definition: buildDefinition({ conditions: [senderCondition], actions: [{ type: 'block_event', params: {} }] }),
  });

  const error = await sendTestDocument({ user, teamId: team.id });

  expect(error).toMatchObject({ code: 'ADMIN_RULE_BLOCKED' });
  expect(await countRuleMatches(logRule.id)).toEqual(1);
  expect(await countRuleMatches(blockRule.id)).toEqual(1);
});

test('[ADMIN][RULES][ENGINE]: a block stops lower priority rules even with stopOnMatch off', async () => {
  const { user, team } = await seedUser();

  const senderCondition = { field: 'sender.email', operator: 'equals', value: user.email } as const;

  const blockRule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    stopOnMatch: false,
    definition: buildDefinition({ conditions: [senderCondition], actions: [{ type: 'block_event', params: {} }] }),
  });

  const logRule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    definition: buildDefinition({ conditions: [senderCondition], actions: [{ type: 'log_only', params: {} }] }),
  });

  const error = await sendTestDocument({ user, teamId: team.id });

  expect(error).toMatchObject({ code: 'ADMIN_RULE_BLOCKED' });
  expect(await countRuleMatches(blockRule.id)).toEqual(1);
  expect(await countRuleMatches(logRule.id)).toEqual(0);
});

test('[ADMIN][RULES][ENGINE]: a monitor rule never stops lower priority rules', async () => {
  const { user, team } = await seedUser();

  const senderCondition = { field: 'sender.email', operator: 'equals', value: user.email } as const;

  // Monitor rules only observe, even when set to stop on match.
  const monitorRule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    mode: 'MONITOR',
    stopOnMatch: true,
    definition: buildDefinition({ conditions: [senderCondition], actions: [{ type: 'block_event', params: {} }] }),
  });

  const logRule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    definition: buildDefinition({ conditions: [senderCondition], actions: [{ type: 'log_only', params: {} }] }),
  });

  const error = await sendTestDocument({ user, teamId: team.id });

  expect(error).toBeNull();
  expect(await countRuleMatches(monitorRule.id)).toEqual(1);
  expect(await countRuleMatches(logRule.id)).toEqual(1);
});

test('[ADMIN][RULES][ENGINE]: a saved rule that no longer parses is skipped', async () => {
  const { user, team } = await seedUser();

  const senderCondition = { field: 'sender.email', operator: 'equals', value: user.email } as const;

  // An empty group fails the definition schema, as a rule saved before a schema change might. If
  // the rule ran anyway, the empty group would match and the send would be blocked.
  const brokenRule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    definition: buildDefinition({
      conditions: [senderCondition, { type: 'group', match: 'all', children: [] }],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  const logRule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    definition: buildDefinition({ conditions: [senderCondition], actions: [{ type: 'log_only', params: {} }] }),
  });

  const error = await sendTestDocument({ user, teamId: team.id });

  expect(error).toBeNull();
  expect(await countRuleMatches(brokenRule.id)).toEqual(0);
  expect(await countRuleMatches(logRule.id)).toEqual(1);
});

test('[ADMIN][RULES][ENGINE]: a failed action is recorded, and the other actions still run', async () => {
  const { user } = await seedUser();

  // A name change belongs to no organisation, so turning off organisation emails fails. The editor
  // doesn't offer the action on this trigger, but a failing action must not break the event.
  const rule = await seedRule({
    trigger: 'USER_NAME_CHANGED',
    definition: buildDefinition({
      conditions: [{ field: 'user.email', operator: 'equals', value: user.email }],
      actions: [
        { type: 'disable_emails', params: {} },
        { type: 'flag_account_for_review', params: { reason: 'Changed their name' } },
      ],
    }),
  });

  const renamed = await callFate(await apiSignInAs(user), {
    kind: 'mutation',
    name: 'viewer.updateProfile',
    input: {
      name: 'Renamed User',
      signature: '',
    },
    select: ['id'],
  });

  expect(renamed.ok).toBe(true);

  const updatedUser = assertFound(
    await db.query.users.findFirst({
      where: eq(users.id, user.id),
    }),
    'user',
  );

  expect(updatedUser.name).toEqual('Renamed User');

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.actionsRun).toEqual([
    { type: 'disable_emails', status: 'failed', error: expect.any(String) },
    { type: 'flag_account_for_review', status: 'ran' },
  ]);

  const tagCount = await db.$count(adminTags, and(eq(adminTags.userId, user.id), eq(adminTags.adminRuleId, rule.id)));

  expect(tagCount).toEqual(1);
});

test('[ADMIN][RULES][ENGINE]: an exempt organisation skips the rule entirely', async () => {
  const { user, team } = await seedUser();

  const document = await seedDraftDocument(user, team.id, ['recipient@example.com']);

  await db
    .update(fields)
    .set({
      type: FieldType.SIGNATURE,
      fieldMeta: FIELD_SIGNATURE_META_DEFAULT_VALUES,
    })
    .where(eq(fields.envelopeId, document.id));

  const rule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    exemptOrganisationIds: [team.organisationId],
    definition: buildDefinition({
      conditions: [{ field: 'sender.email', operator: 'equals', value: user.email }],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  await sendDocument({ envelopeId: document.id, user, teamId: team.id, sendEmail: false });

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
    }),
    'envelope',
  );
  expect(envelope.status).toEqual('PENDING');

  // Exempt rules are never evaluated, so no match is recorded either.
  const matchCount = await db.$count(adminRuleMatches, eq(adminRuleMatches.ruleId, rule.id));

  expect(matchCount).toEqual(0);
});

test('[ADMIN][RULES][ENGINE]: disable_user disables the sender, and without a block the send goes through', async () => {
  const { user, team } = await seedUser();

  const document = await seedDraftDocument(user, team.id, ['recipient@example.com']);

  await db
    .update(fields)
    .set({
      type: FieldType.SIGNATURE,
      fieldMeta: FIELD_SIGNATURE_META_DEFAULT_VALUES,
    })
    .where(eq(fields.envelopeId, document.id));

  const rule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    definition: buildDefinition({
      conditions: [{ field: 'sender.email', operator: 'equals', value: user.email }],
      actions: [{ type: 'disable_user', params: {} }],
    }),
  });

  await sendDocument({ envelopeId: document.id, user, teamId: team.id, sendEmail: false });

  const updatedUser = assertFound(
    await db.query.users.findFirst({
      where: eq(users.id, user.id),
    }),
    'user',
  );
  expect(updatedUser.banned).toBe(true);

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
    }),
    'envelope',
  );
  expect(envelope.status).toEqual('PENDING');

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );
  expect(match.actionsRun).toEqual([{ type: 'disable_user', status: 'ran' }]);
});

test('[ADMIN][RULES][ENGINE]: disable_user never disables a site admin, and the action is recorded as failed', async () => {
  const { user: adminUser, team } = await seedUser({ isAdmin: true });

  const document = await seedDraftDocument(adminUser, team.id, ['recipient@example.com']);

  await db
    .update(fields)
    .set({
      type: FieldType.SIGNATURE,
      fieldMeta: FIELD_SIGNATURE_META_DEFAULT_VALUES,
    })
    .where(eq(fields.envelopeId, document.id));

  const rule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    definition: buildDefinition({
      conditions: [{ field: 'sender.email', operator: 'equals', value: adminUser.email }],
      actions: [{ type: 'disable_user', params: {} }],
    }),
  });

  await sendDocument({ envelopeId: document.id, user: adminUser, teamId: team.id, sendEmail: false });

  const updatedAdminUser = assertFound(
    await db.query.users.findFirst({
      where: eq(users.id, adminUser.id),
    }),
    'user',
  );
  expect(updatedAdminUser.banned).toBe(false);

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );
  expect(match.actionsRun).toEqual([
    { type: 'disable_user', status: 'failed', error: 'Admin accounts cannot be disabled by a rule' },
  ]);
});

test('[ADMIN][RULES][ENGINE]: disable_emails turns off email for the organisation, including the send that triggered it', async () => {
  const { user, team } = await seedUser();

  const document = await seedDraftDocument(user, team.id, ['recipient@example.com']);

  await db
    .update(fields)
    .set({
      type: FieldType.SIGNATURE,
      fieldMeta: FIELD_SIGNATURE_META_DEFAULT_VALUES,
    })
    .where(eq(fields.envelopeId, document.id));

  const rule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    definition: buildDefinition({
      conditions: [{ field: 'sender.email', operator: 'equals', value: user.email }],
      actions: [{ type: 'disable_emails', params: {} }],
    }),
  });

  await sendDocument({ envelopeId: document.id, user, teamId: team.id });

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.actionsRun).toEqual([{ type: 'disable_emails', status: 'ran' }]);

  const organisation = assertFound(
    await db.query.organisations.findFirst({
      where: eq(organisations.id, team.organisationId),
      columns: {},
      with: {
        organisationClaim: {
          columns: {
            flags: true,
          },
        },
      },
    }),
    'organisation',
  );

  expect(organisation.organisationClaim.flags).toMatchObject({ disableEmails: true });

  // The flag is set before the send queues its signing email, so that email isn't sent either.
  const recipient = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.envelopeId, document.id),
    }),
    'recipient',
  );

  await waitForRecipientJob({ jobId: 'send.signing.requested.email', recipientId: recipient.id });

  const sentEmailCount = await db.$count(
    documentAuditLogs,
    and(eq(documentAuditLogs.envelopeId, document.id), eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT)),
  );

  expect(sentEmailCount).toEqual(0);
});

test('[ADMIN][RULES][ENGINE]: a blocked resend leaves the signing link and the reminder cycle untouched', async ({
  page,
}) => {
  const { user, team } = await seedUser();

  const document = await seedPendingDocument(user, team.id, ['recipient@example.com']);
  const [recipient] = document.recipients;

  // A resend that goes through renews the link (setting expiresAt) and restarts the reminder cycle.
  await db
    .update(recipients)
    .set({
      reminderCount: 2,
    })
    .where(eq(recipients.id, recipient.id));

  await seedRule({
    trigger: 'EMAIL_SENT',
    definition: buildDefinition({
      conditions: [
        { field: 'sender.email', operator: 'equals', value: user.email },
        { field: 'email.type', operator: 'is', value: 'reminder' },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  await apiSignin({ page, email: user.email });

  const response = await resendDocumentInApp({
    page,
    teamId: team.id,
    envelopeId: document.id,
    recipientIds: [recipient.id],
  });

  expect(response.status()).toBe(403);

  const { error } = await response.json();

  expect(error.json.data.code).toEqual('ADMIN_RULE_BLOCKED');

  const updatedRecipient = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, recipient.id),
    }),
    'recipient',
  );

  expect(updatedRecipient.expiresAt).toBeNull();
  expect(updatedRecipient.reminderCount).toEqual(2);
});

test('[ADMIN][RULES][ENGINE]: a rule that turns off emails also stops the resend that triggered it', async ({
  page,
}) => {
  const { user, team } = await seedUser();

  const document = await seedPendingDocument(user, team.id, ['recipient@example.com']);
  const [recipient] = document.recipients;

  await db
    .update(recipients)
    .set({
      reminderCount: 2,
    })
    .where(eq(recipients.id, recipient.id));

  const rule = await seedDisableEmailsRule({ user, emailType: 'reminder' });

  await apiSignin({ page, email: user.email });

  const response = await resendDocumentInApp({
    page,
    teamId: team.id,
    envelopeId: document.id,
    recipientIds: [recipient.id],
  });

  expect(response.status()).toBe(200);

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.actionsRun).toEqual([{ type: 'disable_emails', status: 'ran' }]);

  // The resend goes through, restarting the reminder cycle, but sends no email.
  const updatedRecipient = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, recipient.id),
    }),
    'recipient',
  );

  expect(updatedRecipient.reminderCount).toEqual(0);
  expect(await countSentEmails({ envelopeId: document.id })).toEqual(0);
});

test('[ADMIN][RULES][ENGINE]: a resend to recipients without an email address is not checked', async ({ page }) => {
  const { user, team } = await seedUser();

  const document = await seedPendingDocument(user, team.id, ['recipient@example.com']);
  const [recipient] = document.recipients;

  await db
    .update(recipients)
    .set({
      email: '',
    })
    .where(eq(recipients.id, recipient.id));

  const rule = await seedRule({
    trigger: 'EMAIL_SENT',
    definition: buildDefinition({
      conditions: [
        { field: 'sender.email', operator: 'equals', value: user.email },
        { field: 'email.type', operator: 'is', value: 'reminder' },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  await apiSignin({ page, email: user.email });

  const response = await resendDocumentInApp({
    page,
    teamId: team.id,
    envelopeId: document.id,
    recipientIds: [recipient.id],
  });

  expect(response.status()).toBe(200);
  expect(await countRuleMatches(rule.id)).toEqual(0);
});

test('[ADMIN][RULES][ENGINE]: the signing emails of a sent document are checked again when their jobs send them', async () => {
  const { user, team } = await seedUser();

  const document = await seedDraftDocument(user, team.id, ['first@example.com', 'second@example.com']);

  await db
    .update(fields)
    .set({
      type: FieldType.SIGNATURE,
      fieldMeta: FIELD_SIGNATURE_META_DEFAULT_VALUES,
    })
    .where(eq(fields.envelopeId, document.id));

  // A monitor rule records every evaluation that matches, without blocking the emails.
  const rule = await seedRule({
    trigger: 'EMAIL_SENT',
    mode: 'MONITOR',
    definition: buildDefinition({
      conditions: [
        { field: 'sender.email', operator: 'equals', value: user.email },
        { field: 'email.type', operator: 'is', value: 'signing_request' },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  await sendDocument({ envelopeId: document.id, user, teamId: team.id });

  const documentRecipients = await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, document.id),
  });

  await Promise.all(
    documentRecipients.map(async (recipient) =>
      waitForRecipientJob({ jobId: 'send.signing.requested.email', recipientId: recipient.id }),
    ),
  );

  const matches = await db.query.adminRuleMatches.findMany({
    where: eq(adminRuleMatches.ruleId, rule.id),
  });

  // Once by `sendDocument` for both emails, then again by each email's job.
  const recipientCounts = matches.map((match) => match.eventSnapshot['email.recipient_count']);

  expect(recipientCounts.map(Number).sort((a, b) => a - b)).toEqual([1, 1, 2]);
});

test('[ADMIN][RULES][ENGINE]: signing requests to recipients without an email address are not checked', async () => {
  const { user, team } = await seedUser();

  const document = await seedDraftDocument(user, team.id, ['recipient@example.com']);

  await db
    .update(fields)
    .set({
      type: FieldType.SIGNATURE,
      fieldMeta: FIELD_SIGNATURE_META_DEFAULT_VALUES,
    })
    .where(eq(fields.envelopeId, document.id));

  await db
    .update(recipients)
    .set({
      email: '',
    })
    .where(eq(recipients.envelopeId, document.id));

  const rule = await seedRule({
    trigger: 'EMAIL_SENT',
    definition: buildDefinition({
      conditions: [
        { field: 'sender.email', operator: 'equals', value: user.email },
        { field: 'email.type', operator: 'is', value: 'signing_request' },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  const error = await sendDocument({ envelopeId: document.id, user, teamId: team.id })
    .then(() => null)
    .catch((error_: unknown) => AppError.parseError(error_));

  expect(error).toBeNull();

  // There's nothing to email, so the job marks the recipient as sent without checking either.
  const recipient = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.envelopeId, document.id),
    }),
    'recipient',
  );

  await waitForRecipientJob({ jobId: 'send.signing.requested.email', recipientId: recipient.id });

  const updatedRecipient = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, recipient.id),
    }),
    'recipient',
  );

  expect(updatedRecipient.sendStatus).toEqual(SendStatus.SENT);
  expect(await countRuleMatches(rule.id)).toEqual(0);
});

test('[ADMIN][RULES][ENGINE]: a blocked signing request for the next sequential step is not sent', async () => {
  const { user, team } = await seedUser();

  const { document, first, second } = await seedSequentialDocument({ user, teamId: team.id });

  const rule = await seedRule({
    trigger: 'EMAIL_SENT',
    definition: buildDefinition({
      conditions: [
        { field: 'sender.email', operator: 'equals', value: user.email },
        { field: 'email.type', operator: 'is', value: 'signing_request' },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  await completeAsRecipient({ token: first.token, envelopeId: document.id });

  // The rules run in the signing email job, on the app server.
  await waitForRecipientJob({ jobId: 'send.signing.requested.email', recipientId: second.id });

  // The first signature still completes, but the second recipient gets no email and isn't marked as sent.
  const documentRecipients = await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, document.id),
    orderBy: asc(recipients.id),
  });

  expect(documentRecipients.map(({ signingStatus, sendStatus }) => ({ signingStatus, sendStatus }))).toEqual([
    { signingStatus: 'SIGNED', sendStatus: 'SENT' },
    { signingStatus: 'NOT_SIGNED', sendStatus: 'NOT_SENT' },
  ]);

  const sentEmailCount = await db.$count(
    documentAuditLogs,
    and(
      eq(documentAuditLogs.envelopeId, document.id),
      eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT),
      sql`${documentAuditLogs.data}->>'recipientId' = ${String(second.id)}`,
    ),
  );

  expect(sentEmailCount).toEqual(0);

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.actionsRun).toEqual([{ type: 'block_event', status: 'ran' }]);
  expect(match.eventSnapshot['email.recipient_count']).toEqual(1);
});

test('[ADMIN][RULES][ENGINE]: a blocked signing request after an admin removes the current signer is not sent', async () => {
  const { user, team } = await seedUser();

  const { document, first, second } = await seedSequentialDocument({ user, teamId: team.id });

  const rule = await seedRule({
    trigger: 'EMAIL_SENT',
    definition: buildDefinition({
      conditions: [
        { field: 'sender.email', operator: 'equals', value: user.email },
        { field: 'email.type', operator: 'is', value: 'signing_request' },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  // Removing the first signer moves the document on to the second.
  await callTrpcOrThrow(await newAdminApi(), 'admin.recipient.delete', {
    id: first.id,
    reason: 'Removed by an E2E test',
  });

  await waitForRecipientJob({ jobId: 'send.signing.requested.email', recipientId: second.id });

  const updatedSecond = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, second.id),
    }),
    'recipient',
  );

  expect(updatedSecond.sendStatus).toEqual(SendStatus.NOT_SENT);

  const sentEmailCount = await db.$count(
    documentAuditLogs,
    and(
      eq(documentAuditLogs.envelopeId, document.id),
      eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT),
      sql`${documentAuditLogs.data}->>'recipientId' = ${String(second.id)}`,
    ),
  );

  expect(sentEmailCount).toEqual(0);

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.actionsRun).toEqual([{ type: 'block_event', status: 'ran' }]);
});

test('[ADMIN][RULES][ENGINE]: a rule that turns off emails also stops the signing request that triggered it', async () => {
  const { user, team } = await seedUser();

  const { document, first, second } = await seedSequentialDocument({ user, teamId: team.id });

  const rule = await seedDisableEmailsRule({ user, emailType: 'signing_request' });

  await completeAsRecipient({ token: first.token, envelopeId: document.id });

  await waitForRecipientJob({ jobId: 'send.signing.requested.email', recipientId: second.id });

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.actionsRun).toEqual([{ type: 'disable_emails', status: 'ran' }]);

  // As if the organisation's emails were already off: no email, and the recipient isn't marked as sent.
  const updatedSecond = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, second.id),
    }),
    'recipient',
  );

  expect(updatedSecond.sendStatus).toEqual(SendStatus.NOT_SENT);
  expect(await countSentEmails({ envelopeId: document.id, recipientId: second.id })).toEqual(0);
});

test('[ADMIN][RULES][ENGINE]: blocked completion emails are not sent', async () => {
  const { user, team } = await seedUser();

  const document = await seedPendingDocument(user, team.id, ['recipient@example.com']);
  const [recipient] = document.recipients;

  const rule = await seedRule({
    trigger: 'EMAIL_SENT',
    definition: buildDefinition({
      conditions: [
        { field: 'sender.email', operator: 'equals', value: user.email },
        { field: 'email.type', operator: 'is', value: 'completed' },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  await completeAsRecipient({ token: recipient.token, envelopeId: document.id });

  // Sealing the document starts the completion emails job, which runs the rules on the app server.
  await waitForEnvelopeJob({ jobId: 'send.document.completed.emails', envelopeId: document.id });

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.actionsRun).toEqual([{ type: 'block_event', status: 'ran' }]);

  // The owner and the recipient would each have been emailed.
  expect(match.eventSnapshot['email.recipient_count']).toEqual(2);

  const sentEmailCount = await db.$count(
    documentAuditLogs,
    and(
      eq(documentAuditLogs.envelopeId, document.id),
      eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT),
      sql`${documentAuditLogs.data}->>'emailType' = 'DOCUMENT_COMPLETED'`,
    ),
  );

  expect(sentEmailCount).toEqual(0);
});

test('[ADMIN][RULES][ENGINE]: a rule that turns off emails also stops the completion emails that triggered it', async () => {
  const { user, team } = await seedUser();

  const document = await seedPendingDocument(user, team.id, ['recipient@example.com']);
  const [recipient] = document.recipients;

  const rule = await seedDisableEmailsRule({ user, emailType: 'completed' });

  await completeAsRecipient({ token: recipient.token, envelopeId: document.id });

  await waitForEnvelopeJob({ jobId: 'send.document.completed.emails', envelopeId: document.id });

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.actionsRun).toEqual([{ type: 'disable_emails', status: 'ran' }]);

  const sentEmailCount = await db.$count(
    documentAuditLogs,
    and(
      eq(documentAuditLogs.envelopeId, document.id),
      eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT),
      sql`${documentAuditLogs.data}->>'emailType' = 'DOCUMENT_COMPLETED'`,
    ),
  );

  expect(sentEmailCount).toEqual(0);
});

test('[ADMIN][RULES][ENGINE]: blocked rejection emails are not sent', async () => {
  const { user, team } = await seedUser();

  const document = await seedPendingDocument(user, team.id, ['recipient@example.com']);
  const [recipient] = document.recipients;

  // The job marks the recipient as sent only after emailing them, which shows whether it got that far.
  await db
    .update(recipients)
    .set({
      sendStatus: SendStatus.NOT_SENT,
    })
    .where(eq(recipients.id, recipient.id));

  const rule = await seedRule({
    trigger: 'EMAIL_SENT',
    definition: buildDefinition({
      conditions: [
        { field: 'sender.email', operator: 'equals', value: user.email },
        { field: 'email.type', operator: 'is', value: 'rejected' },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  await rejectAsRecipient({ token: recipient.token, envelopeId: document.id, reason: 'Not for me' });

  await waitForRecipientJob({ jobId: 'send.signing.rejected.emails', recipientId: recipient.id });

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.actionsRun).toEqual([{ type: 'block_event', status: 'ran' }]);

  // The recipient's confirmation and the owner's notice.
  expect(match.eventSnapshot['email.recipient_count']).toEqual(2);

  const updatedRecipient = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, recipient.id),
    }),
    'recipient',
  );

  expect(updatedRecipient.sendStatus).toEqual(SendStatus.NOT_SENT);
});

test("[ADMIN][RULES][ENGINE]: a rule that turns off emails stops the rejection confirmation, but not the owner's notice", async () => {
  const { user, team } = await seedUser();

  const document = await seedPendingDocument(user, team.id, ['recipient@example.com']);
  const [recipient] = document.recipients;

  const rule = await seedDisableEmailsRule({ user, emailType: 'rejected' });

  await rejectAsRecipient({ token: recipient.token, envelopeId: document.id, reason: 'Not for me' });

  await waitForRecipientJob({ jobId: 'send.signing.rejected.emails', recipientId: recipient.id });

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.actionsRun).toEqual([{ type: 'disable_emails', status: 'ran' }]);

  // The owner's notice uses Graffiti's own email, so it still goes out; the recipient's confirmation
  // does not.
  await waitForDevInboxMessage({ to: user.email });
  await expectDevInboxMessageCount(recipient.email, 0);
});

test('[ADMIN][RULES][ENGINE]: a blocked automatic reminder is not sent, and no more are scheduled', async () => {
  const { user, team } = await seedUser();

  const document = await seedPendingDocument(user, team.id, ['recipient@example.com']);
  const [recipient] = document.recipients;

  // With reminders on, a reminder that goes through schedules the next one.
  await db
    .update(documentMetas)
    .set({
      reminderSettings: DEFAULT_ENVELOPE_REMINDER_SETTINGS,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  await db
    .update(recipients)
    .set({
      sentAt: new Date(),
    })
    .where(eq(recipients.id, recipient.id));

  const rule = await seedRule({
    trigger: 'EMAIL_SENT',
    definition: buildDefinition({
      conditions: [
        { field: 'sender.email', operator: 'equals', value: user.email },
        { field: 'email.type', operator: 'is', value: 'reminder' },
      ],
      actions: [{ type: 'block_event', params: {} }],
    }),
  });

  await triggerSigningReminder(recipient.id);

  await waitForRecipientJob({ jobId: 'internal.process-signing-reminder', recipientId: recipient.id });

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.actionsRun).toEqual([{ type: 'block_event', status: 'ran' }]);

  // A background job has no request, so the document's source is left out rather than guessed.
  expect(match.eventSnapshot).not.toHaveProperty(['envelope.source']);

  const sentEmailCount = await db.$count(
    documentAuditLogs,
    and(eq(documentAuditLogs.envelopeId, document.id), eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT)),
  );

  expect(sentEmailCount).toEqual(0);

  // The block ends the recipient's automatic reminders.
  const updatedRecipient = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, recipient.id),
    }),
    'recipient',
  );

  expect(updatedRecipient.nextReminderAt).toBeNull();
});

test('[ADMIN][RULES][ENGINE]: a rule that turns off emails also stops the automatic reminder that triggered it', async () => {
  const { user, team } = await seedUser();

  const document = await seedPendingDocument(user, team.id, ['recipient@example.com']);
  const [recipient] = document.recipients;

  // With reminders on, a reminder that goes through schedules the next one.
  await db
    .update(documentMetas)
    .set({
      reminderSettings: DEFAULT_ENVELOPE_REMINDER_SETTINGS,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  await db
    .update(recipients)
    .set({
      sentAt: new Date(),
    })
    .where(eq(recipients.id, recipient.id));

  const rule = await seedDisableEmailsRule({ user, emailType: 'reminder' });

  await triggerSigningReminder(recipient.id);

  await waitForRecipientJob({ jobId: 'internal.process-signing-reminder', recipientId: recipient.id });

  const match = assertFound(
    await db.query.adminRuleMatches.findFirst({
      where: eq(adminRuleMatches.ruleId, rule.id),
    }),
    'adminRuleMatch',
  );

  expect(match.actionsRun).toEqual([{ type: 'disable_emails', status: 'ran' }]);
  expect(await countSentEmails({ envelopeId: document.id })).toEqual(0);

  const updatedRecipient = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, recipient.id),
    }),
    'recipient',
  );

  expect(updatedRecipient.nextReminderAt).toBeNull();
});

test('[ADMIN][RULES][ENGINE]: reminders stop for documents owned by a disabled team member', async () => {
  const { team } = await seedUser();

  // Disabling an organisation owner turns off the whole organisation's emails, so the owner here is a member.
  const member = await seedTeamMember({ teamId: team.id });

  const document = await seedPendingDocument(member, team.id, ['recipient@example.com']);
  const [recipient] = document.recipients;

  // With reminders on, a reminder that goes through schedules the next one.
  await db
    .update(documentMetas)
    .set({
      reminderSettings: DEFAULT_ENVELOPE_REMINDER_SETTINGS,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  await db
    .update(recipients)
    .set({
      sentAt: new Date(),
    })
    .where(eq(recipients.id, recipient.id));

  await callTrpcOrThrow(await newAdminApi(), 'admin.user.disable', { id: member.id });

  await triggerSigningReminder(recipient.id);

  await waitForRecipientJob({ jobId: 'internal.process-signing-reminder', recipientId: recipient.id });

  const sentEmailCount = await db.$count(
    documentAuditLogs,
    and(eq(documentAuditLogs.envelopeId, document.id), eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT)),
  );

  expect(sentEmailCount).toEqual(0);

  const updatedRecipient = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, recipient.id),
    }),
    'recipient',
  );

  expect(updatedRecipient.nextReminderAt).toBeNull();
});

test('[ADMIN][RULES][ENGINE]: the cleanup job deletes matches older than the retention period', async () => {
  // Disabled and scoped to an address nobody uses, so it never runs: the matches only need a rule.
  const rule = await seedRule({
    trigger: 'DOCUMENT_SENT',
    mode: 'DISABLED',
    definition: buildDefinition({
      conditions: [{ field: 'sender.email', operator: 'equals', value: seedTestEmail() }],
      actions: [{ type: 'log_only', params: {} }],
    }),
  });

  const seedMatch = async (daysAgo: number) =>
    assertFound(
      (
        await db
          .insert(adminRuleMatches)
          .values({
            id: generateDatabaseId('admin_rule_match'),
            createdAt: DateTime.now().minus({ days: daysAgo }).toJSDate(),
            ruleId: rule.id,
            mode: 'MONITOR',
            trigger: 'DOCUMENT_SENT',
            eventSnapshot: {},
            actionsRun: [],
          })
          .returning()
      )[0],
      'adminRuleMatch',
    );

  const expiredMatch = await seedMatch(ADMIN_RULE_MATCH_RETENTION_DAYS + 1);
  const recentMatch = await seedMatch(ADMIN_RULE_MATCH_RETENTION_DAYS - 1);

  // The job runs on the app server, as the daily schedule would run it.
  await triggerScheduled({ cron: '0 3 * * *' });

  await expect
    .poll(
      async () =>
        await db.query.adminRuleMatches.findFirst({
          where: eq(adminRuleMatches.id, expiredMatch.id),
        }),
      { timeout: 15_000 },
    )
    .toBeUndefined();

  const keptMatch = await db.query.adminRuleMatches.findFirst({
    where: eq(adminRuleMatches.id, recentMatch.id),
  });

  expect(keptMatch).toBeDefined();
});
