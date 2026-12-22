import {
  DocumentStatus,
  DocumentVisibility,
  EnvelopeType,
  ReadStatus,
  SendStatus,
  SigningStatus,
  TeamMemberRole,
  TeamType,
} from "@graffiti/shared/records/enums.ts";
import type { User } from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { and, count, eq, gte, inArray } from "drizzle-orm";
import { nanoid } from "nanoid";

import { closeNodeDb, db } from "../client";
import {
  documentAuditLogs,
  envelopes,
  recipients,
  teamMembers,
  teams,
  users,
} from "../schema/index";
import { seedBlankDocument } from "./documents";
import { insertSeedTeam } from "./insert-team";
import { seedTeamMembers } from "./teams";

/**
 * One-off seed script: creates three teams with analytics-friendly data, owned by
 * `admin@graffiti.test` (created by `initial-seed.ts`).
 *
 * Run via:
 *   cd apps/graffiti && pnpm exec tsx --env-file=.env db/seed/analytics-seed.ts
 *
 * Produces (idempotent: an existing team with the same URL is deleted and recreated):
 *   - analytics-quiet   "Quiet Team"   2 members, 3 documents
 *   - analytics-steady  "Steady Team"  4 members, ~25 documents over 90 days
 *   - analytics-busy    "Busy Team"    8 members, ~180 documents over 12 months
 *
 * Definitions used by the analytics dashboard:
 *   - "sent"                  = a DOCUMENT_SENT audit log (one per non-DRAFT document)
 *   - "created"               = Envelope.createdAt
 *   - "members"               = the team's members
 */

const ADMIN_EMAIL = "admin@graffiti.test";
const ADMIN_PASSWORD = "password";
const MEMBER_EMAIL_DOMAIN = "test.graffiti.test";
const WEBAPP_URL = process.env.APP_URL ?? "http://localhost:49000";

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

const NOW = new Date();

// ---------------------------------------------------------------------------
// Deterministic pseudo random (LCG) so re-runs produce the same shape.
// ---------------------------------------------------------------------------

let seedState = 20_260_922;

const resetRandom = (seed: number) => {
  seedState = seed;
};

const rand = () => {
  seedState = (seedState * 1_103_515_245 + 12_345) & 0x7f_ff_ff_ff;
  return seedState / 0x7f_ff_ff_ff;
};

const randInt = (minInclusive: number, maxInclusive: number) =>
  minInclusive + Math.floor(rand() * (maxInclusive - minInclusive + 1));

const pick = <T>(items: ReadonlyArray<T>): T => items[Math.floor(rand() * items.length)];

const shuffle = <T>(items: Array<T>): Array<T> => {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
};

const pickWeightedIndex = (weights: Array<number>): number => {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let cursor = rand() * total;

  for (let i = 0; i < weights.length; i += 1) {
    cursor -= weights[i];

    if (cursor <= 0) {
      return i;
    }
  }

  return weights.length - 1;
};

// ---------------------------------------------------------------------------
// Time helpers
// ---------------------------------------------------------------------------

const notInFuture = (date: Date) =>
  date.getTime() > NOW.getTime() ? new Date(NOW.getTime() - MINUTE_MS) : date;

/**
 * A timestamp `daysAgo` days back, at a random working hour (09:00-17:59 local).
 */
const atDaysAgo = (daysAgo: number) => {
  const date = new Date(NOW.getTime() - daysAgo * DAY_MS);
  date.setHours(randInt(9, 17), randInt(0, 59), randInt(0, 59), 0);

  return notInFuture(date);
};

const isWeekend = (daysAgo: number) => {
  const day = new Date(NOW.getTime() - daysAgo * DAY_MS).getDay();

  return day === 0 || day === 6;
};

// ---------------------------------------------------------------------------
// Static content
// ---------------------------------------------------------------------------

const DOCUMENT_TITLES = [
  "Master Services Agreement - Northwind",
  "NDA - Contoso Partnership",
  "Employment Offer - J. Alvarez",
  "SOW #14 - Platform Migration",
  "Vendor Agreement - Acme Logistics",
  "Lease Renewal - 12 Harbour St",
  "Consulting Agreement - Q3",
  "Data Processing Addendum - Fabrikam",
  "Contractor Agreement - M. Chen",
  "Purchase Order 2026-0917",
  "Reseller Agreement - Globex",
  "Board Resolution - September",
  "Equity Grant - S. Patel",
  "Sponsorship Agreement - DevConf",
  "Freelance Contract - Design Sprint",
  "Insurance Certificate - Fleet",
  "IP Assignment - Project Atlas",
  "Subscription Renewal - Initech",
  "Change Order #3 - Warehouse Fitout",
  "Referral Agreement - Umbrella Corp",
];

const RECIPIENT_NAMES = [
  "Ava Thompson",
  "Liam Okafor",
  "Sofia Martinez",
  "Noah Kimura",
  "Isabella Rossi",
  "Ethan Brooks",
  "Mia Johansson",
  "Lucas Ferreira",
];

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type MemberSpec = {
  name: string;
  role: TeamMemberRole;
};

type DocumentSpec = {
  daysAgo: number;
  status: DocumentStatus;
  senderIndex: number;
  visibility: DocumentVisibility;
};

type TeamSpec = {
  url: string;
  name: string;
  members: Array<MemberSpec>;
  buildDocuments: () => Array<DocumentSpec>;
};

type SeededTeamSummary = {
  url: string;
  name: string;
  memberCount: number;
  documentsByStatus: Record<string, number>;
  documentsByVisibility: Record<string, number>;
};

// ---------------------------------------------------------------------------
// Document spec builders
// ---------------------------------------------------------------------------

/**
 * Builds an exact status pool from ratios, then shuffles it so the statuses are
 * spread across the timeline rather than clustered.
 */
const buildStatusPool = (
  total: number,
  ratios: Partial<Record<DocumentStatus, number>>,
): Array<DocumentStatus> => {
  const entries = Object.values(DocumentStatus).flatMap(
    (status): Array<[DocumentStatus, number]> => {
      const ratio = ratios[status];

      return ratio === undefined ? [] : [[status, ratio]];
    },
  );
  const pool: Array<DocumentStatus> = [];

  for (const [status, ratio] of entries) {
    const count = Math.round(total * ratio);

    for (let i = 0; i < count; i += 1) {
      pool.push(status);
    }
  }

  // Round-off correction so the pool has exactly `total` entries.
  while (pool.length < total) {
    pool.push(DocumentStatus.COMPLETED);
  }

  while (pool.length > total) {
    pool.pop();
  }

  return shuffle(pool);
};

/**
 * Assigns restricted visibilities to documents sent by the admin (sender index 0),
 * so managers cannot see them through the "owner" escape hatch.
 */
const assignVisibilities = (
  specs: Array<DocumentSpec>,
  counts: { admin: number; managerAndAbove: number },
  adminSenderIndex: number,
) => {
  const candidates = shuffle(specs.map((_spec, index) => index));
  const assigned = { admin: 0, managerAndAbove: 0 };

  for (const specIndex of candidates) {
    if (assigned.admin >= counts.admin && assigned.managerAndAbove >= counts.managerAndAbove) {
      break;
    }

    const spec = specs[specIndex];

    if (assigned.admin < counts.admin) {
      spec.visibility = DocumentVisibility.ADMIN;
      spec.senderIndex = adminSenderIndex;
      assigned.admin += 1;
      continue;
    }

    spec.visibility = DocumentVisibility.MANAGER_AND_ABOVE;
    spec.senderIndex = adminSenderIndex;
    assigned.managerAndAbove += 1;
  }
};

const buildQuietDocuments = (): Array<DocumentSpec> => [
  {
    daysAgo: 20,
    status: DocumentStatus.DRAFT,
    senderIndex: 0,
    visibility: DocumentVisibility.EVERYONE,
  },
  {
    daysAgo: 45,
    status: DocumentStatus.DRAFT,
    senderIndex: 1,
    visibility: DocumentVisibility.EVERYONE,
  },
  {
    daysAgo: 8,
    status: DocumentStatus.PENDING,
    senderIndex: 0,
    visibility: DocumentVisibility.EVERYONE,
  },
];

const buildSteadyDocuments = (): Array<DocumentSpec> => {
  // ~10 in the last 30 days, ~8 in days 30-59, ~7 in days 60-89 => 25 total.
  const dayBuckets: Array<[number, number, number]> = [
    [0, 29, 10],
    [30, 59, 8],
    [60, 89, 7],
  ];

  const daysAgoList: Array<number> = [];

  for (const [from, to, count] of dayBuckets) {
    for (let i = 0; i < count; i += 1) {
      daysAgoList.push(randInt(from, to));
    }
  }

  const statuses = buildStatusPool(daysAgoList.length, {
    [DocumentStatus.COMPLETED]: 0.6,
    [DocumentStatus.PENDING]: 0.2,
    [DocumentStatus.DRAFT]: 0.1,
    [DocumentStatus.REJECTED]: 0.05,
    [DocumentStatus.CANCELLED]: 0.05,
  });

  // Senders: admin (0), manager (1) and one member (2).
  const specs: Array<DocumentSpec> = daysAgoList.map((daysAgo, index) => ({
    daysAgo,
    status: statuses[index],
    senderIndex: index % 3,
    visibility: DocumentVisibility.EVERYONE,
  }));

  assignVisibilities(specs, { admin: 2, managerAndAbove: 2 }, 0);

  return specs;
};

const BUSY_DOCUMENT_COUNT = 180;
const BUSY_WINDOW_DAYS = 365;

const buildBusyDocuments = (): Array<DocumentSpec> => {
  // Weight each day so recent weekdays are far more likely than old weekend days.
  const weights = Array.from({ length: BUSY_WINDOW_DAYS }, (_, daysAgo) => {
    const recency = 1 - daysAgo / BUSY_WINDOW_DAYS;
    const trend = 0.3 + 1.7 * recency;
    const weekdayFactor = isWeekend(daysAgo) ? 0.2 : 1;

    return trend * weekdayFactor;
  });

  const daysAgoList = Array.from({ length: BUSY_DOCUMENT_COUNT }, () => pickWeightedIndex(weights));

  const statuses = buildStatusPool(daysAgoList.length, {
    [DocumentStatus.COMPLETED]: 0.7,
    [DocumentStatus.PENDING]: 0.15,
    [DocumentStatus.DRAFT]: 0.08,
    [DocumentStatus.REJECTED]: 0.04,
    [DocumentStatus.CANCELLED]: 0.03,
  });

  // Six senders out of eight members, with uneven volume.
  const senderWeights = [3, 5, 4, 2, 3, 1];

  const specs: Array<DocumentSpec> = daysAgoList.map((daysAgo, index) => ({
    daysAgo,
    status: statuses[index],
    senderIndex: pickWeightedIndex(senderWeights),
    visibility: DocumentVisibility.EVERYONE,
  }));

  assignVisibilities(specs, { admin: 6, managerAndAbove: 0 }, 0);

  return specs;
};

// ---------------------------------------------------------------------------
// Team specs
// ---------------------------------------------------------------------------

const TEAM_SPECS: Array<TeamSpec> = [
  {
    url: "analytics-quiet",
    name: "Quiet Team",
    members: [{ name: "Harper Quinn", role: TeamMemberRole.MEMBER }],
    buildDocuments: buildQuietDocuments,
  },
  {
    url: "analytics-steady",
    name: "Steady Team",
    members: [
      { name: "Marcus Lindqvist", role: TeamMemberRole.MANAGER },
      { name: "Elena Rossi", role: TeamMemberRole.MEMBER },
      { name: "Priya Natarajan", role: TeamMemberRole.MEMBER },
    ],
    buildDocuments: buildSteadyDocuments,
  },
  {
    url: "analytics-busy",
    name: "Busy Team",
    members: [
      { name: "Jonas Weber", role: TeamMemberRole.ADMIN },
      { name: "Amara Okonkwo", role: TeamMemberRole.MANAGER },
      { name: "Diego Alvarez", role: TeamMemberRole.MEMBER },
      { name: "Hana Sato", role: TeamMemberRole.MEMBER },
      { name: "Oliver Bennett", role: TeamMemberRole.MEMBER },
      { name: "Chloe Dubois", role: TeamMemberRole.MEMBER },
      { name: "Ravi Menon", role: TeamMemberRole.MEMBER },
    ],
    buildDocuments: buildBusyDocuments,
  },
];

// ---------------------------------------------------------------------------
// Seeding helpers
// ---------------------------------------------------------------------------

const toEmailSlug = (name: string) => name.toLowerCase().replaceAll(/[^a-z0-9]+/g, ".");

const getAdminUser = async () => {
  const admin = await db.query.users.findFirst({
    where: eq(users.email, ADMIN_EMAIL),
  });

  if (!admin) {
    throw new Error(`User ${ADMIN_EMAIL} not found. Run the initial seed first (npm run db:seed).`);
  }

  return admin;
};

/**
 * Deletes an existing team with the given URL (and its documents) so the seed can
 * recreate it from scratch. Mirrors the cleanup done by `deleteTeam`.
 */
const deleteExistingTeam = async (teamUrl: string, ownerUserId: number) => {
  const existingTeam = await db.query.teams.findFirst({
    where: eq(teams.url, teamUrl),
  });

  if (!existingTeam) {
    return false;
  }

  if (existingTeam.ownerUserId !== ownerUserId) {
    throw new Error(`Team "${teamUrl}" exists but belongs to a different owner. Aborting.`);
  }

  // Audit logs are only SetNull on envelope delete, so purge them explicitly.
  await db
    .delete(documentAuditLogs)
    .where(
      inArray(
        documentAuditLogs.envelopeId,
        db
          .select({ id: envelopes.id })
          .from(envelopes)
          .where(eq(envelopes.teamId, existingTeam.id)),
      ),
    );

  await db.delete(teams).where(eq(teams.id, existingTeam.id));

  return true;
};

const seedDocument = async ({
  spec,
  index,
  teamId,
  senders,
}: {
  spec: DocumentSpec;
  index: number;
  teamId: number;
  senders: Array<User>;
}) => {
  const sender = senders[spec.senderIndex];

  if (!sender) {
    throw new Error(`Sender index ${spec.senderIndex} is out of range`);
  }

  const createdAt = atDaysAgo(spec.daysAgo);

  const baseTitle = DOCUMENT_TITLES[index % DOCUMENT_TITLES.length];
  const title =
    index >= DOCUMENT_TITLES.length
      ? `${baseTitle} (${Math.floor(index / DOCUMENT_TITLES.length) + 1})`
      : baseTitle;

  const isSent = spec.status !== DocumentStatus.DRAFT;
  const isCompleted = spec.status === DocumentStatus.COMPLETED;

  // Sent a few minutes to a couple of hours after creation.
  const sentAt = notInFuture(new Date(createdAt.getTime() + randInt(5, 180) * MINUTE_MS));

  // Completed 0.5-5 days after being sent.
  const completedAt = notInFuture(new Date(sentAt.getTime() + randInt(12, 120) * HOUR_MS));

  const envelope = await seedBlankDocument(sender, teamId, {
    createDocumentOptions: {
      title,
      status: spec.status,
      visibility: spec.visibility,
      createdAt,
      updatedAt: isCompleted ? completedAt : isSent ? sentAt : createdAt,
      ...(isCompleted ? { completedAt } : null),
    },
  });

  const recipientName = pick(RECIPIENT_NAMES);

  await db.insert(recipients).values({
    envelopeId: envelope.id,
    name: recipientName,
    email: `${toEmailSlug(recipientName)}@example.com`,
    token: nanoid(),
    sendStatus: isSent ? SendStatus.SENT : SendStatus.NOT_SENT,
    readStatus: isSent ? ReadStatus.OPENED : ReadStatus.NOT_OPENED,
    signingStatus: isCompleted ? SigningStatus.SIGNED : SigningStatus.NOT_SIGNED,
    signedAt: isCompleted ? completedAt : null,
    signingOrder: 1,
  });

  if (isSent) {
    await db.insert(documentAuditLogs).values({
      envelopeId: envelope.id,
      type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENT,
      createdAt: sentAt,
      userId: sender.id,
      email: sender.email,
      name: sender.name,
      data: {},
    });
  }

  return envelope;
};

const seedAnalyticsTeam = async ({
  spec,
  admin,
}: {
  spec: TeamSpec;
  admin: User;
}): Promise<SeededTeamSummary> => {
  console.log("");
  console.log(`[SEEDING]: ${spec.name} (${spec.url})`);

  const wasDeleted = await deleteExistingTeam(spec.url, admin.id);

  if (wasDeleted) {
    console.log(`  Existing team "${spec.url}" deleted, recreating.`);
  } else {
    console.log(`  No existing team "${spec.url}", creating.`);
  }

  const team = await insertSeedTeam({
    ownerUserId: admin.id,
    name: spec.name,
    url: spec.url,
    type: TeamType.TEAM,
  });

  const members = await seedTeamMembers({
    teamId: team.id,
    members: spec.members.map((memberSpec) => ({
      name: memberSpec.name,
      email: `${spec.url}-${toEmailSlug(memberSpec.name)}@${MEMBER_EMAIL_DOMAIN}`,
      role: memberSpec.role,
    })),
  });

  console.log(`  Members attached: ${members.length + 1} (incl. admin)`);

  const senders: Array<User> = [admin, ...members];
  const documentSpecs = spec.buildDocuments();

  let index = 0;

  for (const documentSpec of documentSpecs) {
    await seedDocument({ spec: documentSpec, index, teamId: team.id, senders });
    index += 1;
  }

  console.log(`  Documents created: ${documentSpecs.length}`);

  const documentsByStatus = documentSpecs.reduce<Record<string, number>>((acc, documentSpec) => {
    acc[documentSpec.status] = (acc[documentSpec.status] ?? 0) + 1;
    return acc;
  }, {});

  const documentsByVisibility = documentSpecs.reduce<Record<string, number>>(
    (acc, documentSpec) => {
      acc[documentSpec.visibility] = (acc[documentSpec.visibility] ?? 0) + 1;
      return acc;
    },
    {},
  );

  return {
    url: team.url,
    name: team.name,
    memberCount: members.length + 1,
    documentsByStatus,
    documentsByVisibility,
  };
};

/**
 * Re-queries the database so the printed summary reflects what was actually stored
 * rather than what the specs intended.
 */
const verifyTeam = async (teamUrl: string) => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.url, teamUrl),
  });

  if (!team) {
    throw new Error(`Team ${teamUrl} not found`);
  }

  const [memberRow] = await db
    .select({ total: count() })
    .from(teamMembers)
    .where(eq(teamMembers.teamId, team.id));

  const memberCount = memberRow.total;

  const statusGroups = await db
    .select({ status: envelopes.status, total: count() })
    .from(envelopes)
    .where(and(eq(envelopes.teamId, team.id), eq(envelopes.type, EnvelopeType.DOCUMENT)))
    .groupBy(envelopes.status);

  const [sentLog] = await db
    .select({ total: count() })
    .from(documentAuditLogs)
    .innerJoin(envelopes, eq(envelopes.id, documentAuditLogs.envelopeId))
    .where(
      and(
        eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENT),
        eq(envelopes.teamId, team.id),
        eq(envelopes.type, EnvelopeType.DOCUMENT),
      ),
    );

  const countCreatedSince = async (since: Date) => {
    const [row] = await db
      .select({ total: count() })
      .from(envelopes)
      .where(
        and(
          eq(envelopes.teamId, team.id),
          eq(envelopes.type, EnvelopeType.DOCUMENT),
          gte(envelopes.createdAt, since),
        ),
      );

    return row.total;
  };

  const last30Days = await countCreatedSince(new Date(NOW.getTime() - 30 * DAY_MS));
  const last90Days = await countCreatedSince(new Date(NOW.getTime() - 90 * DAY_MS));

  const byStatus = Object.fromEntries(statusGroups.map((group) => [group.status, group.total]));

  return {
    teamUrl,
    memberCount,
    byStatus,
    totalDocuments: statusGroups.reduce((sum, group) => sum + group.total, 0),
    sentLogCount: sentLog.total,
    last30Days,
    last90Days,
  };
};

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

const seedAnalytics = async () => {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "The analytics seed deletes and recreates teams and must not run in production.",
    );
  }

  const admin = await getAdminUser();

  console.log(`[SEEDING]: Creating teams owned by ${admin.email}`);

  const summaries: Array<SeededTeamSummary> = [];

  for (const [index, spec] of TEAM_SPECS.entries()) {
    // Reset the generator per team so each team's shape is independent of the others.
    resetRandom(20_260_922 + index * 1000);

    summaries.push(await seedAnalyticsTeam({ spec, admin }));
  }

  console.log("");
  console.log("[SEEDING]: Verification (queried from database)");

  for (const summary of summaries) {
    const verified = await verifyTeam(summary.url);

    console.log("");
    console.log(`  ${summary.name} - ${WEBAPP_URL}/t/${summary.url}/analytics`);
    console.log(`    Members:            ${verified.memberCount}`);
    console.log(
      `    Documents:          ${verified.totalDocuments} ${JSON.stringify(verified.byStatus)}`,
    );
    console.log(`    Visibility:         ${JSON.stringify(summary.documentsByVisibility)}`);
    console.log(`    DOCUMENT_SENT logs: ${verified.sentLogCount}`);
    console.log(`    Created last 30d:   ${verified.last30Days}`);
    console.log(`    Created last 90d:   ${verified.last90Days}`);
  }

  console.log("");
  console.log("[SEEDING]: Done.");
  console.log(`  Admin email:    ${ADMIN_EMAIL}`);
  console.log(`  Admin password: ${ADMIN_PASSWORD}`);

  for (const summary of summaries) {
    console.log(`  ${WEBAPP_URL}/t/${summary.url}/analytics`);
  }
};

const main = async () => {
  try {
    await seedAnalytics();
  } catch (error) {
    console.error("[SEEDING]: Failed to seed analytics teams.");
    console.error(error);
    process.exitCode = 1;
  } finally {
    await closeNodeDb();
  }
};

if (process.argv[1]?.endsWith("analytics-seed.ts")) {
  void main();
}
