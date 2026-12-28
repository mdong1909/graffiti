import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FiledValueSetBy } from "@graffiti/shared/records/enums.ts";
import { calendarDayAt } from "@graffiti/shared/time/time.ts";
import { and, eq, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import { files } from "../../../db/schema/index";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import { findOrCreateVendor } from "../vendors/find-or-create-vendor.server";
import { getDay } from "./file-status";
import { requireFilesTeam } from "./require-files-team.server";
import type { UpdateFileInput } from "./schema";

/** Changes what a person gave a value for. */
export const updateFile = async (
  userId: number,
  { id, name, description, vendor, broker, addedOn }: UpdateFileInput,
  now = new Date(),
) => {
  const estateId = await requireFilesTeam(userId, "files.tag");

  const createdAt =
    addedOn === undefined
      ? undefined
      : getMomentOn(addedOn, await getEstateTimeZone(estateId), now);

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(files)
      .set({
        // Drizzle refuses an update that sets nothing.
        updatedAt: new Date(),
        name,
        createdAt,
        ...(description !== undefined && {
          description,
          descriptionSetBy: FiledValueSetBy.PERSON,
        }),
        ...(broker !== undefined && {
          brokerId: broker === null ? null : await findOrCreateVendor(tx, estateId, broker),
          brokerSetBy: FiledValueSetBy.PERSON,
        }),
        ...(vendor !== undefined && {
          vendorId: vendor === null ? null : await findOrCreateVendor(tx, estateId, vendor),
          vendorSetBy: FiledValueSetBy.PERSON,
        }),
      })
      .where(
        and(
          isTeamDocument(estateId, id),
          vendor !== undefined || broker !== undefined || createdAt !== undefined
            ? isNull(files.bidId)
            : undefined,
        ),
      )
      .returning({
        id: files.id,
      });

    if (!updated) {
      throw notFound();
    }
  });
};

/** When a file counts as added on `day`. The upload itself keeps its own time in the file's log. */
const getMomentOn = (day: string, timeZone: string, now: Date) => {
  const at = calendarDayAt(day, timeZone);

  if (at === null || day > getDay(now, timeZone)) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "A file cannot be added on a later day",
      userMessage: "Pick today or an earlier day.",
    });
  }

  return new Date(Math.min(at, now.getTime()));
};

const isTeamDocument = (estateId: number, id: string) =>
  and(eq(files.id, id), eq(files.estateId, estateId), isNull(files.deletedAt));

const notFound = () =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: "File not found",
  });
