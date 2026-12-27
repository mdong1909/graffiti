import { and, asc, eq, lte, ne } from "drizzle-orm";

import { db } from "../../../db/client";
import { issues } from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import { getDay } from "../files/file-status";
import { lockTeam } from "./insert-issue.server";
import { getQuietDays, isQuietReportDue } from "./quiet";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Tells the owner of every issue that has gone quiet, again each week it stays so. Gives how many it told. */
export const reportQuietIssues = async (now: Date) => {
  // A day early, since the estate's day can be ahead. `isQuietReportDue` decides.
  const waiting = await db
    .select({
      id: issues.id,
      estateId: issues.estateId,
    })
    .from(issues)
    .where(
      and(
        ne(issues.status, "DONE"),
        lte(issues.lastUpdateAt, new Date(now.getTime() - 6 * DAY_MS)),
      ),
    )
    .orderBy(asc(issues.id));

  let reported = 0;

  for (const { id, estateId } of waiting) {
    const timeZone = await getEstateTimeZone(estateId);
    const today = getDay(now, timeZone);

    const wasReported = await db.transaction(async (tx) => {
      await lockTeam(tx, estateId);

      const [issue] = await tx.select().from(issues).where(eq(issues.id, id)).for("no key update");
      const days = {
        status: issue.status,
        updatedOn: getDay(issue.lastUpdateAt, timeZone),
        reportedOn: issue.quietReportedAt && getDay(issue.quietReportedAt, timeZone),
      };
      const quietDays = getQuietDays(days, today);

      if (quietDays === null || !isQuietReportDue(days, today)) {
        return false;
      }

      await tx
        .update(issues)
        .set({
          quietReportedAt: now,
        })
        .where(eq(issues.id, id));
      await recordEvent(tx, {
        kind: "issues.quiet",
        estateId,
        actor: null,
        thingId: id,
        data: {
          title: issue.title,
          days: quietDays,
        },
      });

      return true;
    });

    if (wasReported) {
      reported += 1;
    }
  }

  return reported;
};
