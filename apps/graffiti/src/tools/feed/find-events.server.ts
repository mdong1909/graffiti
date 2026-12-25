import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { clampPage } from "@graffiti/shared/table/rows.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, desc, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { events, users } from "../../../db/schema/index";
import { findContractLinks } from "../esignature/documents/find-contract-links.server";
import { findEventKind, REPORTING_TOOLS, TOOL_EVENTS } from "../events";
import type { ReportingTool } from "../events";
import { findFileLinks } from "../files/find-file-links.server";
import { findTenderLinks } from "../tenders/find-tenders.server";

type FindEventsOptions = {
  teamId: number;
  role: TeamMemberRole;
  /** From 1. One past the end gives the last page. */
  page: number;
  perPage: number;
};

/** A page of what happened in the team, the latest first, from the tools the role may see. */
export const findEvents = async ({ teamId, role, page, perPage }: FindEventsOptions) => {
  const kinds = REPORTING_TOOLS.filter((tool) =>
    hasPermission(role, TOOL_EVENTS[tool].permission),
  ).flatMap((tool) => Object.keys(TOOL_EVENTS[tool].kinds));

  const isShown = and(eq(events.teamId, teamId), inArray(events.kind, kinds));

  const total = await db.$count(events, isShown);

  const rows = await db
    .select({
      event: events,
      avatarImageId: users.avatarImageId,
    })
    .from(events)
    .leftJoin(users, eq(users.id, events.actorId))
    .where(isShown)
    .orderBy(desc(events.createdAt), desc(events.id))
    .limit(perPage)
    .offset((clampPage(page, perPage, total) - 1) * perPage);

  const idsOf = (tool: ReportingTool) => [
    ...new Set(
      rows.flatMap(({ event }) =>
        event.thingType === TOOL_EVENTS[tool].thingType ? event.thingId : [],
      ),
    ),
  ];

  const links = {
    esignature: await findContractLinks(teamId, idsOf("esignature")),
    files: await findFileLinks(teamId, idsOf("files")),
    tenders: await findTenderLinks(teamId, idsOf("tenders")),
  };

  return {
    total,
    events: rows.flatMap(({ event, avatarImageId }) => {
      const found = findEventKind(event.kind);
      const text = found?.definition.read(event.data);

      if (!found || !text) {
        logger.warn(
          { eventId: event.id, kind: event.kind },
          "An event has data its kind can't read",
        );

        return [];
      }

      return {
        id: event.id,
        tool: found.tool,
        actorName: event.actorName || event.actorEmail,
        avatarImageId,
        ...text,
        href: links[found.tool].get(event.thingId) ?? null,
        at: event.createdAt.getTime(),
      };
    }),
  };
};

export type FeedEventRecord = Awaited<ReturnType<typeof findEvents>>["events"][number];
