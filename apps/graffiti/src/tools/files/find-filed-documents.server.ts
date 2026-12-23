import { SuggestionStatus } from "@graffiti/shared/records/enums.ts";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "../../../db/client";
import {
  filedDocumentFiles,
  filedDocuments,
  teams,
  users,
  vendors,
  workAreas,
} from "../../../db/schema/index";
import { getContractStatus, getDay } from "./contract-status";

type FindFiledDocumentsOptions = {
  teamId: number;
  /** Every one the team has, when left out. */
  ids?: ReadonlyArray<string>;
  now: Date;
};

/** A team's filed documents, the last signed first, with their days and status in the estate's time zone. */
export const findFiledDocuments = async ({ teamId, ids, now }: FindFiledDocumentsOptions) => {
  const rows = await db
    .select({
      document: filedDocuments,
      vendor: vendors.name,
      area: workAreas.name,
      datesConfirmedBy: confirmers.name,
      endedBy: enders.name,
    })
    .from(filedDocuments)
    .leftJoin(vendors, eq(vendors.id, filedDocuments.vendorId))
    .leftJoin(workAreas, eq(workAreas.id, filedDocuments.areaId))
    .leftJoin(confirmers, eq(confirmers.id, filedDocuments.datesConfirmedById))
    .leftJoin(enders, eq(enders.id, filedDocuments.endedById))
    .where(and(eq(filedDocuments.teamId, teamId), ids && inArray(filedDocuments.id, [...ids])))
    .orderBy(desc(filedDocuments.signedAt), asc(filedDocuments.id));

  const files = await db
    .select({
      id: filedDocumentFiles.id,
      title: filedDocumentFiles.title,
      filedDocumentId: filedDocumentFiles.filedDocumentId,
    })
    .from(filedDocumentFiles)
    .innerJoin(filedDocuments, eq(filedDocuments.id, filedDocumentFiles.filedDocumentId))
    .where(and(eq(filedDocuments.teamId, teamId), ids && inArray(filedDocuments.id, [...ids])))
    .orderBy(asc(filedDocumentFiles.order));

  const timeZone = await getEstateTimeZone(teamId);
  const today = getDay(now, timeZone);

  return rows.map(({ document, vendor, area, datesConfirmedBy, endedBy }) => ({
    id: document.id,
    name: document.name,
    description: document.description,
    vendor,
    area,
    signedOn: getDay(document.signedAt, timeZone),
    startsOn: document.startsOn,
    endsOn: document.endsOn,
    status: getContractStatus(document, today),
    areDatesConfirmed: document.datesConfirmedAt !== null,
    datesConfirmedBy,
    endedOn: document.endedAt && getDay(document.endedAt, timeZone),
    endedBy,
    sourceId: document.sourceId,
    files: files
      .filter(({ filedDocumentId }) => filedDocumentId === document.id)
      .map(({ id, title }) => ({ id, title })),
  }));
};

export type FiledDocumentDetails = Awaited<ReturnType<typeof findFiledDocuments>>[number];

/** The names of the areas of work a document can be given. */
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

const confirmers = alias(users, "confirmers");
const enders = alias(users, "enders");
