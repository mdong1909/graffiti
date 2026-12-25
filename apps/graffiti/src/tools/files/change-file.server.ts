import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FiledValueSetBy } from "@graffiti/shared/records/enums.ts";
import { and, eq, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import { files } from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { findOrCreateVendor } from "./add-file.server";
import { requireFilesTeam } from "./require-files-team.server";
import type { ConfirmFileDatesInput, UpdateFileInput } from "./schema";

/** Changes what a person gave a value for. Giving dates confirms them, so it takes `files.manage`. */
export const updateFile = async (
  userId: number,
  { id, name, description, vendor, dates }: UpdateFileInput,
) => {
  const teamId = await requireFilesTeam(userId, "files.tag");

  if (dates) {
    await requireFilesTeam(userId, "files.manage");
  }

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(files)
      .set({
        // Drizzle refuses an update that sets nothing.
        updatedAt: new Date(),
        name,
        ...(description !== undefined && {
          description,
          descriptionSetBy: FiledValueSetBy.PERSON,
        }),
        ...(vendor !== undefined && {
          vendorId: vendor === null ? null : await findOrCreateVendor(tx, teamId, vendor),
          vendorSetBy: FiledValueSetBy.PERSON,
        }),
        ...(dates && confirmedDates(userId, dates)),
      })
      .where(isTeamDocument(teamId, id))
      .returning({
        id: files.id,
      });

    if (!updated) {
      throw notFound();
    }
  });
};

export const confirmFileDates = async (userId: number, { id, dates }: ConfirmFileDatesInput) => {
  const teamId = await requireFilesTeam(userId, "files.manage");

  const [updated] = await db
    .update(files)
    .set(confirmedDates(userId, dates))
    .where(isTeamDocument(teamId, id))
    .returning({
      id: files.id,
    });

  if (!updated) {
    throw notFound();
  }
};

/** Marks a contract ended from now. Whoever did it first stays on record. */
export const endFile = async (userId: number, id: string) => {
  const teamId = await requireFilesTeam(userId, "files.manage");

  await db.transaction(async (tx) => {
    const [ended] = await tx
      .update(files)
      .set({
        endedAt: new Date(),
        endedById: userId,
      })
      .where(and(isTeamDocument(teamId, id), isNull(files.endedAt)))
      .returning({
        name: files.name,
      });

    if (!ended) {
      return;
    }

    await recordEvent(tx, {
      kind: "files.ended",
      teamId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title: ended.name,
      },
    });
  });
};

const confirmedDates = (userId: number, dates: ConfirmFileDatesInput["dates"]) => ({
  ...dates,
  datesSetBy: FiledValueSetBy.PERSON,
  datesConfirmedAt: new Date(),
  datesConfirmedById: userId,
});

const isTeamDocument = (teamId: number, id: string) =>
  and(eq(files.id, id), eq(files.teamId, teamId), isNull(files.deletedAt));

const notFound = () =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: "File not found",
  });
