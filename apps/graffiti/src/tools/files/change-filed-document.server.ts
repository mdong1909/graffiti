import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FiledValueSetBy, SuggestionStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { filedDocuments, workAreas } from "../../../db/schema/index";
import { findOrCreateVendor } from "./file-document.server";
import { requireFilesTeam } from "./require-files-team.server";
import type { ConfirmFiledDocumentDatesInput, UpdateFiledDocumentInput } from "./schema";

/** Changes what a person gave a value for. Giving dates confirms them, so it takes `files.manage`. */
export const updateFiledDocument = async (
  userId: number,
  { id, name, description, vendor, area, dates }: UpdateFiledDocumentInput,
) => {
  const teamId = await requireFilesTeam(userId, "files.tag");

  if (dates) {
    await requireFilesTeam(userId, "files.manage");
  }

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(filedDocuments)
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
        ...(area !== undefined && {
          areaId: await findAreaId(tx, teamId, area),
          areaSetBy: FiledValueSetBy.PERSON,
        }),
        ...(dates && confirmedDates(userId, dates)),
      })
      .where(isTeamDocument(teamId, id))
      .returning({
        id: filedDocuments.id,
      });

    if (!updated) {
      throw notFound();
    }
  });
};

export const confirmFiledDocumentDates = async (
  userId: number,
  { id, dates }: ConfirmFiledDocumentDatesInput,
) => {
  const teamId = await requireFilesTeam(userId, "files.manage");

  const [updated] = await db
    .update(filedDocuments)
    .set(confirmedDates(userId, dates))
    .where(isTeamDocument(teamId, id))
    .returning({
      id: filedDocuments.id,
    });

  if (!updated) {
    throw notFound();
  }
};

/** Marks a contract ended from now. Whoever did it first stays on record. */
export const endFiledDocument = async (userId: number, id: string) => {
  const teamId = await requireFilesTeam(userId, "files.manage");

  await db
    .update(filedDocuments)
    .set({
      endedAt: new Date(),
      endedById: userId,
    })
    .where(and(isTeamDocument(teamId, id), isNull(filedDocuments.endedAt)));
};

const confirmedDates = (userId: number, dates: ConfirmFiledDocumentDatesInput["dates"]) => ({
  ...dates,
  datesSetBy: FiledValueSetBy.PERSON,
  datesConfirmedAt: new Date(),
  datesConfirmedById: userId,
});

const isTeamDocument = (teamId: number, id: string) =>
  and(eq(filedDocuments.id, id), eq(filedDocuments.teamId, teamId));

const findAreaId = async (tx: Tx, teamId: number, name: string) => {
  const [area] = await tx
    .select({
      id: workAreas.id,
    })
    .from(workAreas)
    .where(
      and(
        eq(workAreas.teamId, teamId),
        eq(workAreas.name, name),
        eq(workAreas.status, SuggestionStatus.APPROVED),
      ),
    );

  if (!area) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "The estate has no such area of work.",
    });
  }

  return area.id;
};

const notFound = () =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: "File not found",
  });
