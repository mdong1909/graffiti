import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { wallClock } from "@graffiti/shared/time/time.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, count, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "../../../db/client";
import { events } from "../../../db/schema/index";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import { findEquipmentLinks } from "../equipment/find-equipment.server";
import { findContractLinks } from "../esignature/documents/find-contract-links.server";
import { findEventKind, REPORTING_TOOLS, TOOL_EVENTS } from "../events";
import type { ReportingTool } from "../events";
import { findFileLinks } from "../files/find-file-links.server";
import { findCommentWords } from "../issues/comment-texts.server";
import { ZCommentEventSchema } from "../issues/events";
import { findIssueLinks } from "../issues/find-issue-links.server";
import { findMapLinks } from "../map/find-map.server";
import { findTenderLinks } from "../tenders/find-tenders.server";

// The size of the id's column, past which Postgres refuses the comparison.
const ZCursorSchema = z.coerce.number().int().min(1).max(2_147_483_647);

type FindEventsOptions = {
  teamId: number;
  access: MemberAccess;
  /** Only what this person did. */
  actorId?: number;
  /** The id of the event these come after, further back in time. From the latest when left out. */
  after?: string;
  take: number;
};

/** What happened in the team, the latest first, from the tools the person may see. */
export const findEvents = async ({ teamId, access, actorId, after, take }: FindEventsOptions) => {
  const cursor = after === undefined ? null : ZCursorSchema.safeParse(after);

  if (cursor && !cursor.success) {
    return [];
  }

  const found: Array<ReadableEvent> = [];
  let afterId = cursor?.data;

  // Fewer events than asked for means the feed has ended, so ones that can't be read are made up for.
  while (found.length < take) {
    const missing = take - found.length;
    const rows = await findRows({ teamId, access, actorId, afterId, take: missing });

    found.push(...rows.flatMap(readRow));
    afterId = rows.at(-1)?.id;

    if (rows.length < missing) {
      break;
    }
  }

  const [links, words] = await Promise.all([
    findLinks(teamId, found),
    findCommentWords(
      teamId,
      found.flatMap(({ commentId }) => commentId ?? []),
    ),
  ]);

  return found.map(({ thingId, thingType: _, commentId, ...event }) => ({
    ...event,
    detail: commentId === null ? event.detail : (words.get(commentId) ?? null),
    href: links[event.tool].get(thingId) ?? null,
  }));
};

export type FeedEventRecord = Awaited<ReturnType<typeof findEvents>>[number];

type FindRowsOptions = {
  teamId: number;
  access: MemberAccess;
  actorId: number | undefined;
  afterId: number | undefined;
  take: number;
};

const listReadableKinds = (access: MemberAccess) =>
  REPORTING_TOOLS.filter((tool) => hasPermission(access, TOOL_EVENTS[tool].permission)).flatMap(
    (tool) => Object.keys(TOOL_EVENTS[tool].kinds),
  );

/** The latest thing each person did in the team, by their account's id, from the tools the viewer may see. */
export const findLastEvents = async ({
  teamId,
  access,
}: Pick<FindEventsOptions, "teamId" | "access">) => {
  const rows = await db
    .selectDistinctOn([events.actorId])
    .from(events)
    .where(
      and(
        eq(events.teamId, teamId),
        inArray(events.kind, listReadableKinds(access)),
        isNotNull(events.actorId),
      ),
    )
    .orderBy(events.actorId, desc(events.createdAt), desc(events.id));

  return new Map(
    rows.flatMap((row) =>
      readRow(row).map(
        ({ kind, title, sentence, at }) => [row.actorId, { kind, title, sentence, at }] as const,
      ),
    ),
  );
};

const DAY = 86_400_000;

/**
 * How many things one person did in each tool on each day, in the estate's time zone, from the Sunday 52 weeks before
 * this one through today. Days with nothing are left out.
 */
export const countDailyEvents = async ({
  teamId,
  access,
  actorId,
}: Pick<FindEventsOptions, "teamId" | "access"> & { actorId: number }) => {
  const timeZone = await getEstateTimeZone(teamId);
  const end = wallClock(Date.now(), timeZone).date;
  const endAt = Date.parse(`${end}T00:00:00Z`);
  const start = new Date(endAt - (52 * 7 + new Date(endAt).getUTCDay()) * DAY)
    .toISOString()
    .slice(0, 10);

  const rows = await db
    .select({
      // The column holds UTC without saying so.
      date: sql<string>`to_char((${events.createdAt} at time zone 'UTC') at time zone ${timeZone}, 'YYYY-MM-DD')`.as(
        "date",
      ),
      kind: events.kind,
      count: count(),
    })
    .from(events)
    .where(
      and(
        eq(events.teamId, teamId),
        eq(events.actorId, actorId),
        inArray(events.kind, listReadableKinds(access)),
        sql`${events.createdAt} >= (${start}::timestamp at time zone ${timeZone}) at time zone 'UTC'`,
      ),
    )
    .groupBy(sql`date`, events.kind)
    .orderBy(sql`date`, events.kind);

  const days = new Map<string, { date: string; source: ReportingTool; count: number }>();

  for (const row of rows) {
    const source = findEventKind(row.kind)?.tool;

    if (source) {
      const key = `${row.date} ${source}`;

      days.set(key, {
        date: row.date,
        source,
        count: (days.get(key)?.count ?? 0) + row.count,
      });
    }
  }

  return { start, end, days: [...days.values()] };
};

export type DailyEventCounts = Awaited<ReturnType<typeof countDailyEvents>>;

const findRows = async ({ teamId, access, actorId, afterId, take }: FindRowsOptions) =>
  await db
    .select()
    .from(events)
    .where(
      and(
        eq(events.teamId, teamId),
        inArray(events.kind, listReadableKinds(access)),
        actorId === undefined ? undefined : eq(events.actorId, actorId),
        // Another team's event, or none, gives no row to compare with, and so no events.
        afterId === undefined
          ? undefined
          : sql`(${events.createdAt}, ${events.id}) < (
              select cursor."createdAt", cursor."id" from ${events} as cursor
              where cursor."id" = ${afterId} and cursor."teamId" = ${teamId}
            )`,
      ),
    )
    .orderBy(desc(events.createdAt), desc(events.id))
    .limit(take);

type EventRow = Awaited<ReturnType<typeof findRows>>[number];

const readRow = (event: EventRow) => {
  const found = findEventKind(event.kind);
  const text = found?.definition.read(event.data);

  if (!found || !text) {
    logger.warn({ eventId: event.id, kind: event.kind }, "An event has data its kind can't read");

    return [];
  }

  return [
    {
      id: event.id,
      tool: found.tool,
      kind: event.kind,
      actorName: event.actorName || event.actorEmail,
      ...text,
      at: event.createdAt.getTime(),
      thingType: event.thingType,
      thingId: event.thingId,
      // What it says is looked up, since it can be edited and deleted.
      commentId:
        event.kind === "issues.commented" ? ZCommentEventSchema.parse(event.data).commentId : null,
    },
  ];
};

type ReadableEvent = ReturnType<typeof readRow>[number];

const findLinks = async (teamId: number, found: ReadonlyArray<ReadableEvent>) => {
  const idsOf = (tool: ReportingTool) => [
    ...new Set(
      found.flatMap(({ thingType, thingId }) =>
        thingType === TOOL_EVENTS[tool].thingType ? thingId : [],
      ),
    ),
  ];

  return {
    equipment: await findEquipmentLinks(teamId, idsOf("equipment")),
    esignature: await findContractLinks(teamId, idsOf("esignature")),
    files: await findFileLinks(teamId, idsOf("files")),
    issues: await findIssueLinks(teamId, idsOf("issues")),
    map: await findMapLinks(teamId, idsOf("map")),
    tenders: await findTenderLinks(teamId, idsOf("tenders")),
  };
};
