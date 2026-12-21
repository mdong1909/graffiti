import type { SQL } from 'drizzle-orm';
import { and, desc, eq, exists, ilike, or } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import { envelopes, recipients, teams, users } from '@graffiti/db/schema';

import { MAX_POSTGRES_INT } from '../../constants/app';

const ADMIN_SEARCH_RESULTS_PER_TYPE = 5;

const GROUP_ORDER = ['document', 'user', 'team', 'recipient'] as const;

type AdminGlobalSearchResultType = (typeof GROUP_ORDER)[number];

type AdminGlobalSearchResult = {
  label: string;
  sublabel?: string;
  path: string;
  value: string;
};

export type AdminGlobalSearchGroup = {
  type: AdminGlobalSearchResultType;
  results: Array<AdminGlobalSearchResult>;
};

export type AdminGlobalSearchOptions = {
  query: string;
};

type PartialResults = Partial<Record<AdminGlobalSearchResultType, Array<AdminGlobalSearchResult>>>;

export const adminGlobalSearch = async ({
  query,
}: AdminGlobalSearchOptions): Promise<Array<AdminGlobalSearchGroup>> => {
  const trimmedQuery = query.trim();

  if (trimmedQuery.length === 0) {
    return [];
  }

  const resultsByType = await resolveSearch(trimmedQuery);

  return GROUP_ORDER.flatMap((type) => {
    const results = resultsByType[type] ?? [];

    if (results.length === 0) {
      return [];
    }

    return [
      {
        type,
        results: results.map((result) => ({
          ...result,
          // Append the raw query so cmdk's client-side filter never hides
          // server-verified results.
          value: `${result.value} ${trimmedQuery}`,
        })),
      },
    ];
  });
};

const resolveSearch = async (query: string): Promise<PartialResults> => {
  // Recognized ID prefixes resolve to a single exact lookup.
  if (query.startsWith('envelope_')) {
    return { document: await findDocumentsById(query) };
  }

  // Bare numbers are treated as verified ID lookups only. Oversized numbers
  // fall through to text search.
  const numericId = Number(query);

  if (/^\d+$/.test(query) && numericId <= MAX_POSTGRES_INT) {
    const [user, team, recipient] = await Promise.all([
      findUsersById(numericId),
      findTeamsById(numericId),
      findRecipientsById(numericId),
    ]);

    return { user, team, recipient };
  }

  // Free text searches all resource types in parallel.
  const [document, user, team, recipient] = await Promise.all([
    findDocumentsByText(query),
    findUsersByText(query),
    findTeamsByText(query),
    findRecipientsByText(query),
  ]);

  return {
    document,
    user,
    team,
    recipient,
  };
};

const joinSublabel = (parts: Array<string | null | undefined>) =>
  parts.filter((part) => part && part.length > 0).join(' · ') || undefined;

// ─── Documents ────────────────────────────────────────────────────────────────

const documentQueryConfig = {
  columns: { id: true, title: true },
  with: { user: { columns: { email: true } } },
} as const;

type DocumentRow = {
  id: string;
  title: string;
  user: { email: string };
};

const mapDocument = (envelope: DocumentRow): AdminGlobalSearchResult => ({
  label: envelope.title,
  sublabel: joinSublabel([envelope.id, envelope.user.email]),
  path: `/admin/documents/${envelope.id}`,
  value: `document ${envelope.id} ${envelope.title} ${envelope.user.email}`,
});

const findDocumentsById = async (id: string) => {
  const envelope = await db.query.envelopes.findFirst({
    where: and(eq(envelopes.id, id), eq(envelopes.type, EnvelopeType.DOCUMENT)),
    ...documentQueryConfig,
  });

  return envelope ? [mapDocument(envelope)] : [];
};

const findDocumentsByText = async (query: string) => {
  const rows = await db.query.envelopes.findMany({
    where: and(eq(envelopes.type, EnvelopeType.DOCUMENT), ilike(envelopes.title, `%${query}%`)),
    orderBy: desc(envelopes.createdAt),
    limit: ADMIN_SEARCH_RESULTS_PER_TYPE,
    ...documentQueryConfig,
  });

  return rows.map(mapDocument);
};

// ─── Users ────────────────────────────────────────────────────────────────────

const userColumns = {
  id: true,
  name: true,
  email: true,
} as const;

type UserRow = { id: number; name: string | null; email: string };

const mapUser = (user: UserRow): AdminGlobalSearchResult => ({
  label: user.name || user.email,
  sublabel: joinSublabel([`#${user.id}`, user.email]),
  path: `/admin/users/${user.id}`,
  value: `user ${user.id} ${user.name ?? ''} ${user.email}`,
});

const findUsersById = async (id: number) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, id),
    columns: userColumns,
  });

  return user ? [mapUser(user)] : [];
};

const findUsersByText = async (query: string) => {
  const rows = await db.query.users.findMany({
    where: or(ilike(users.name, `%${query}%`), ilike(users.email, `%${query}%`)),
    orderBy: desc(users.id),
    limit: ADMIN_SEARCH_RESULTS_PER_TYPE,
    columns: userColumns,
  });

  return rows.map(mapUser);
};

// ─── Teams ────────────────────────────────────────────────────────────────────

const teamQueryConfig = {
  columns: { id: true, name: true, url: true },
  with: { owner: { columns: { email: true } } },
} as const;

type TeamRow = { id: number; name: string; url: string; owner: { email: string } };

const mapTeam = (team: TeamRow): AdminGlobalSearchResult => ({
  label: team.name,
  sublabel: joinSublabel([`#${team.id}`, `/${team.url}`, team.owner.email]),
  path: `/admin/teams/${team.id}`,
  value: `team ${team.id} ${team.name} ${team.url} ${team.owner.email}`,
});

const findTeamsById = async (id: number) => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.id, id),
    ...teamQueryConfig,
  });

  return team ? [mapTeam(team)] : [];
};

const findTeamsByText = async (query: string) => {
  const rows = await db.query.teams.findMany({
    where: (team) =>
      or(
        ilike(team.name, `%${query}%`),
        ilike(team.url, `%${query}%`),
        exists(
          db
            .select({ id: users.id })
            .from(users)
            .where(and(eq(users.id, team.ownerUserId), ilike(users.email, `%${query}%`))),
        ),
      ),
    orderBy: desc(teams.createdAt),
    limit: ADMIN_SEARCH_RESULTS_PER_TYPE,
    ...teamQueryConfig,
  });

  return rows.map(mapTeam);
};

// ─── Recipients ───────────────────────────────────────────────────────────────

const recipientQueryConfig = {
  columns: { id: true, name: true, email: true },
  with: { envelope: { columns: { id: true, title: true } } },
} as const;

const isDocumentEnvelope = (envelopeId: SQL | AnyPgColumn) =>
  exists(
    db
      .select({ id: envelopes.id })
      .from(envelopes)
      .where(and(eq(envelopes.id, envelopeId), eq(envelopes.type, EnvelopeType.DOCUMENT))),
  );

type RecipientRow = {
  id: number;
  name: string;
  email: string;
  envelope: { id: string; title: string };
};

const mapRecipient = (recipient: RecipientRow): AdminGlobalSearchResult => ({
  label: recipient.email,
  sublabel: joinSublabel([`#${recipient.id}`, recipient.name, recipient.envelope.title]),
  path: `/admin/documents/${recipient.envelope.id}`,
  value: `recipient ${recipient.id} ${recipient.name} ${recipient.email} ${recipient.envelope.title}`,
});

const findRecipientsById = async (id: number) => {
  const recipient = await db.query.recipients.findFirst({
    where: (recipient) => and(eq(recipient.id, id), isDocumentEnvelope(recipient.envelopeId)),
    ...recipientQueryConfig,
  });

  return recipient ? [mapRecipient(recipient)] : [];
};

const findRecipientsByText = async (query: string) => {
  const rows = await db.query.recipients.findMany({
    where: (recipient) =>
      and(
        isDocumentEnvelope(recipient.envelopeId),
        or(ilike(recipient.email, `%${query}%`), ilike(recipient.name, `%${query}%`)),
      ),
    orderBy: desc(recipients.id),
    limit: ADMIN_SEARCH_RESULTS_PER_TYPE,
    ...recipientQueryConfig,
  });

  return rows.map(mapRecipient);
};
