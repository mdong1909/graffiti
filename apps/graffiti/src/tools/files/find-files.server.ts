import { isPhotoType } from "@graffiti/shared/files/file-types.ts";
import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { and, asc, desc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "../../../db/client";
import { fileVersions, files, users, vendors } from "../../../db/schema/index";
import { findActivity } from "../../server/events/find-activity";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import { findFileEnvelopes } from "../esignature/documents/find-file-envelopes.server";
import { findFileSigners } from "../esignature/documents/find-file-signers.server";
import { findSigningProgress } from "../esignature/documents/find-signing-progress.server";
import { findSignerLeftIds } from "../esignature/signing/find-left-signers.server";
import { findFileIssues } from "../issues/find-file-issues.server";
import { findFileCategoryNames } from "./categories.server";
import { filesEvents } from "./events";
import { getDay, getDaysBetween, getFileStatus } from "./file-status";
import { getTrashCutoff, getTrashEnd } from "./trash";

type FindFilesOptions = {
  teamId: number;
  /** Who is asking. A file in the trash is there for a manager and for whoever uploaded it, until its time is over. */
  viewer: {
    id: number;
    canManage: boolean;
    canSend: boolean;
    canSeeIssues: boolean;
  };
  /** Every one the team has, when left out. */
  ids?: ReadonlyArray<string>;
  now: Date;
};

/** A team's files, the last added first, with their days and status in the estate's time zone. */
export const findFiles = async ({ teamId, viewer, ids, now }: FindFilesOptions) => {
  const shownVersions = selectShownVersions();

  const rows = await db
    .select({
      file: files,
      pdfId: shownVersions.id,
      previewKey: shownVersions.previewKey,
      vendor: vendors.name,
      addedBy: uploaders.name,
      datesConfirmedBy: confirmers.name,
      endedBy: enders.name,
      deletedBy: deleters.name,
    })
    .from(files)
    .innerJoin(shownVersions, eq(shownVersions.fileId, files.id))
    .innerJoin(uploaders, eq(uploaders.id, files.uploadedById))
    .leftJoin(vendors, eq(vendors.id, files.vendorId))
    .leftJoin(confirmers, eq(confirmers.id, files.datesConfirmedById))
    .leftJoin(enders, eq(enders.id, files.endedById))
    .leftJoin(deleters, eq(deleters.id, files.deletedById))
    .where(
      and(
        eq(files.teamId, teamId),
        ids && inArray(files.id, [...ids]),
        or(
          isNull(files.deletedAt),
          and(
            gt(files.deletedAt, getTrashCutoff(now)),
            viewer.canManage ? undefined : eq(files.uploadedById, viewer.id),
          ),
        ),
      ),
    )
    .orderBy(desc(files.createdAt), asc(files.id));

  const fileIds = rows.map(({ file }) => file.id);
  const [requests, signers, categoryNames, issuesOf, activity] = await Promise.all([
    findFileEnvelopes(fileIds),
    findFileSigners(fileIds),
    findFileCategoryNames(fileIds),
    viewer.canSeeIssues ? findFileIssues(teamId, fileIds) : new Map<string, never>(),
    findActivity({ teamId, thingType: filesEvents.thingType, thingIds: fileIds }),
  ]);
  const envelopeIds = [...requests.values()].map(({ envelopeId }) => envelopeId);
  const [progress, stuckIds] = await Promise.all([
    findSigningProgress({
      envelopeIds,
      teamId,
      viewer,
    }),
    findSignerLeftIds(envelopeIds),
  ]);
  const timeZone = await getEstateTimeZone(teamId);
  const today = getDay(now, timeZone);

  return rows.map((row) => {
    const { file, deletedBy, pdfId, vendor, addedBy, datesConfirmedBy, endedBy } = row;
    const request = requests.get(file.id);
    const signing = request && progress.get(request.envelopeId);

    return {
      id: file.id,
      name: file.name,
      description: file.description,
      vendor,
      /** The names of the ones it is in. */
      categories: categoryNames.get(file.id)?.applied ?? [],
      /** The ones the AI isn't sure of, for whoever can say. */
      unsureCategories: (viewer.canManage && categoryNames.get(file.id)?.unsure) || [],
      /** The AI has read it, so having no category means that none fit. */
      areCategoriesChecked: file.categoriesCheckedAt !== null,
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
      deletedOn: file.deletedAt && getDay(file.deletedAt, timeZone),
      deletedBy,
      /** The day the trash lets go of it. */
      goneOn: file.deletedAt && getDay(getTrashEnd(file.deletedAt), timeZone),
      canDelete:
        file.signedAt === null &&
        !request?.wasSent &&
        (viewer.canManage || file.uploadedById === viewer.id),
      /** The version to show, a photo's too. */
      pdfId,
      isPhoto: isPhotoType(file.contentType),
      /** There is a picture of its first page, at `formatPreviewPath(pdfId)`. */
      hasPreview: row.previewKey !== null,
      /** Below 0 once it's over. */
      daysLeft: file.endsOn === null ? null : getDaysBetween(today, file.endsOn),
      envelopeId: request?.envelopeId ?? null,
      envelopeStatus: request?.status ?? null,
      /** The requests before the last, the newest first. */
      earlierEnvelopeIds: request?.earlierIds ?? [],
      signedCount: signing?.signedCount ?? 0,
      signerCount: signing?.signerCount ?? 0,
      isYourTurn: signing?.isYourTurn ?? false,
      /** Someone who still has to sign left, so it can't be completed until they are replaced. */
      hasSignerLeft: request !== undefined && stuckIds.has(request.envelopeId),
      /** The names and emails of everyone ever asked to sign it, for search. */
      signers: signers.get(file.id) ?? [],
      /** The issues it is on, the newest first. */
      issues: issuesOf.get(file.id) ?? [],
      /** What has happened to it, the latest last. */
      activity: activity.get(file.id) ?? [],
    };
  });
};

export type FileDetailsRecord = Awaited<ReturnType<typeof findFiles>>[number];

/** The version of each file that people see: its newest signed one, else its newest upload. */
const selectShownVersions = () =>
  db
    .selectDistinctOn([fileVersions.fileId], {
      id: fileVersions.id,
      fileId: fileVersions.fileId,
      previewKey: fileVersions.previewKey,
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
const deleters = alias(users, "deleters");
