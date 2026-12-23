import { FileVersionKind, SuggestionStatus } from "@graffiti/shared/records/enums.ts";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "../../../db/client";
import { fileVersions, files, teams, users, vendors, workAreas } from "../../../db/schema/index";
import { findFileEnvelopes } from "../esignature/documents/find-file-envelopes.server";
import { getDay, getFileStatus } from "./file-status";

type FindFilesOptions = {
  teamId: number;
  /** Every one the team has, when left out. */
  ids?: ReadonlyArray<string>;
  now: Date;
};

/** A team's files, the last added first, with their days and status in the estate's time zone. */
export const findFiles = async ({ teamId, ids, now }: FindFilesOptions) => {
  const shownVersions = selectShownVersions();

  const rows = await db
    .select({
      file: files,
      pdfId: shownVersions.id,
      vendor: vendors.name,
      area: workAreas.name,
      addedBy: uploaders.name,
      datesConfirmedBy: confirmers.name,
      endedBy: enders.name,
    })
    .from(files)
    .innerJoin(shownVersions, eq(shownVersions.fileId, files.id))
    .innerJoin(uploaders, eq(uploaders.id, files.uploadedById))
    .leftJoin(vendors, eq(vendors.id, files.vendorId))
    .leftJoin(workAreas, eq(workAreas.id, files.areaId))
    .leftJoin(confirmers, eq(confirmers.id, files.datesConfirmedById))
    .leftJoin(enders, eq(enders.id, files.endedById))
    .where(and(eq(files.teamId, teamId), ids && inArray(files.id, [...ids])))
    .orderBy(desc(files.createdAt), asc(files.id));

  const requests = await findFileEnvelopes(rows.map(({ file }) => file.id));
  const timeZone = await getEstateTimeZone(teamId);
  const today = getDay(now, timeZone);

  return rows.map(({ file, pdfId, vendor, area, addedBy, datesConfirmedBy, endedBy }) => ({
    id: file.id,
    name: file.name,
    description: file.description,
    vendor,
    area,
    addedOn: getDay(file.createdAt, timeZone),
    addedBy,
    signedOn: file.signedAt && getDay(file.signedAt, timeZone),
    startsOn: file.startsOn,
    endsOn: file.endsOn,
    status: getFileStatus(file, today),
    areDatesConfirmed: file.datesConfirmedAt !== null,
    datesConfirmedBy,
    endedOn: file.endedAt && getDay(file.endedAt, timeZone),
    endedBy,
    pdfId,
    envelopeId: requests.get(file.id)?.envelopeId ?? null,
    envelopeStatus: requests.get(file.id)?.status ?? null,
  }));
};

export type FileDetailsRecord = Awaited<ReturnType<typeof findFiles>>[number];

/** The names of the areas of work a file can be given. */
export const findAreaNames = async (teamId: number) => {
  const areas = await db
    .select({
      name: workAreas.name,
    })
    .from(workAreas)
    .where(and(eq(workAreas.teamId, teamId), eq(workAreas.status, SuggestionStatus.APPROVED)))
    .orderBy(asc(workAreas.name));

  return areas.map(({ name }) => name);
};

/** The one the estate's settings give its documents, or UTC when they leave it to each signer. */
const getEstateTimeZone = async (teamId: number) => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.id, teamId),
    columns: {
      id: true,
    },
    with: {
      teamGlobalSettings: {
        columns: {
          documentTimezone: true,
        },
      },
    },
  });

  return team?.teamGlobalSettings.documentTimezone ?? "UTC";
};

/** The version of each file that people see: its newest signed one, else its newest upload. */
const selectShownVersions = () =>
  db
    .selectDistinctOn([fileVersions.fileId], {
      id: fileVersions.id,
      fileId: fileVersions.fileId,
    })
    .from(fileVersions)
    .orderBy(
      fileVersions.fileId,
      desc(eq(fileVersions.kind, FileVersionKind.SIGNED)),
      desc(fileVersions.createdAt),
    )
    .as("shownVersions");

const uploaders = alias(users, "uploaders");
const confirmers = alias(users, "confirmers");
const enders = alias(users, "enders");
