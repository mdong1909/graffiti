import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "../../../db/client";
import { events, users } from "../../../db/schema/index";
import { findContractLinks } from "../esignature/documents/find-contract-links.server";
import { findEventKind, REPORTING_TOOLS, TOOL_EVENTS } from "../events";
import type { ReportingTool } from "../events";
import { findFileLinks } from "../files/find-file-links.server";
import { findTenderLinks } from "../tenders/find-tenders.server";

// The size of the id's column, past which Postgres refuses the comparison.
const ZCursorSchema = z.coerce.number().int().min(1).max(2_147_483_647);

type FindEventsOptions = {
  teamId: number;
  role: TeamMemberRole;
  /** The id of the event these come after, further back in time. From the latest when left out. */
  after?: string;
  take: number;
};

/** What happened in the team, the latest first, from the tools the role may see. */
export const findEvents = async ({ teamId, role, after, take }: FindEventsOptions) => {
  const cursor = after === undefined ? null : ZCursorSchema.safeParse(after);

  if (cursor && !cursor.success) {
    return [];
  }

  const found: Array<ReadableEvent> = [];
  let afterId = cursor?.data;

  // Fewer events than asked for means the feed has ended, so ones that can't be read are made up for.
  while (found.length < take) {
    const missing = take - found.length;
    const rows = await findRows({ teamId, role, afterId, take: missing });

    found.push(...rows.flatMap(readRow));
    afterId = rows.at(-1)?.event.id;

    if (rows.length < missing) {
      break;
    }
  }

  const links = await findLinks(teamId, found);

  return found.map(({ thingId, thingType: _, ...event }) => ({
    ...event,
    href: links[event.tool].get(thingId) ?? null,
  }));
};

export type FeedEventRecord = Awaited<ReturnType<typeof findEvents>>[number];

type FindRowsOptions = {
  teamId: number;
  role: TeamMemberRole;
  afterId: number | undefined;
  take: number;
};

const findRows = async ({ teamId, role, afterId, take }: FindRowsOptions) => {
  const kinds = REPORTING_TOOLS.filter((tool) =>
    hasPermission(role, TOOL_EVENTS[tool].permission),
  ).flatMap((tool) => Object.keys(TOOL_EVENTS[tool].kinds));

  return await db
    .select({
      event: events,
      avatarImageId: users.avatarImageId,
    })
    .from(events)
    .leftJoin(users, eq(users.id, events.actorId))
    .where(
      and(
        eq(events.teamId, teamId),
        inArray(events.kind, kinds),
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
};

type EventRow = Awaited<ReturnType<typeof findRows>>[number];

const readRow = ({ event, avatarImageId }: EventRow) => {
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
      actorName: event.actorName || event.actorEmail,
      avatarImageId,
      ...text,
      at: event.createdAt.getTime(),
      thingType: event.thingType,
      thingId: event.thingId,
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
    esignature: await findContractLinks(teamId, idsOf("esignature")),
    files: await findFileLinks(teamId, idsOf("files")),
    tenders: await findTenderLinks(teamId, idsOf("tenders")),
  };
};
