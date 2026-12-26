import { DEFAULT_DOCUMENT_TIME_ZONE } from "@graffiti/shared/constants/time-zones.ts";
import { isPhotoType } from "@graffiti/shared/files/file-types.ts";
import { and, asc, desc, eq, exists, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "../../../db/client";
import {
  fileVersions,
  files,
  teamGlobalSettings,
  teams,
  tenderBids,
  tenderInvites,
  tenders,
  users,
  vendors,
} from "../../../db/schema/index";
import { findFileEnvelopes } from "../esignature/documents/find-file-envelopes.server";
import { findFileSigners } from "../esignature/documents/find-file-signers.server";
import { findSigningProgress } from "../esignature/documents/find-signing-progress.server";
import { findFileCategoryNames } from "./categories.server";
import { getDay, getFileStatus } from "./file-status";
import type { SearchedFile } from "./views";

/**
 * The team's files outside the trash, the last added first, with only what a search reads and shows of them. The rest
 * of what `findFiles` answers with is most of its work, and a search runs on every pause in typing.
 */
export const findSearchedFiles = async (
  teamId: number,
  now: Date,
): Promise<Array<SearchedFile & { id: string; isPhoto: boolean }>> => {
  const rows = await db
    .select({
      id: files.id,
      name: files.name,
      description: files.description,
      contentType: files.contentType,
      createdAt: files.createdAt,
      signedAt: files.signedAt,
      startsOn: files.startsOn,
      endsOn: files.endsOn,
      endedAt: files.endedAt,
      vendor: vendors.name,
      addedBy: ADDED_BY,
      datesConfirmedBy: confirmers.name,
      endedBy: enders.name,
      estateTimeZone: teamGlobalSettings.documentTimezone,
    })
    .from(files)
    .innerJoin(teams, eq(teams.id, files.teamId))
    .innerJoin(teamGlobalSettings, eq(teamGlobalSettings.id, teams.teamGlobalSettingsId))
    .innerJoin(uploaders, eq(uploaders.id, files.uploadedById))
    .leftJoin(vendors, eq(vendors.id, files.vendorId))
    .leftJoin(tenderBids, eq(tenderBids.id, files.bidId))
    .leftJoin(tenderInvites, eq(tenderInvites.id, tenderBids.inviteId))
    .leftJoin(tenders, eq(tenders.id, tenderInvites.tenderId))
    .leftJoin(confirmers, eq(confirmers.id, files.datesConfirmedById))
    .leftJoin(enders, eq(enders.id, files.endedById))
    .where(
      and(
        eq(files.teamId, teamId),
        isNull(files.deletedAt),
        exists(
          db
            .select({
              id: fileVersions.id,
            })
            .from(fileVersions)
            .where(eq(fileVersions.fileId, files.id)),
        ),
      ),
    )
    .orderBy(desc(files.createdAt), asc(files.id));

  // Asked for as a query, because an estate can have more files than a query takes values.
  const fileIds = db
    .select({
      id: files.id,
    })
    .from(files)
    .where(and(eq(files.teamId, teamId), isNull(files.deletedAt)));
  const [requests, signers, categoryNames] = await Promise.all([
    findFileEnvelopes(fileIds),
    findFileSigners(fileIds),
    findFileCategoryNames(fileIds),
  ]);
  // How many have signed says something only while a request is out.
  const progress = await findSigningProgress({
    envelopeIds: [...requests.values()].flatMap(({ status, envelopeId }) =>
      status === "PENDING" ? [envelopeId] : [],
    ),
    teamId,
    viewer: null,
  });
  const timeZone = rows.at(0)?.estateTimeZone ?? DEFAULT_DOCUMENT_TIME_ZONE;
  const today = getDay(now, timeZone);

  return rows.map(({ contentType, createdAt, signedAt, endedAt, estateTimeZone: _, ...file }) => {
    const request = requests.get(file.id);
    const signing = request && progress.get(request.envelopeId);

    return {
      ...file,
      isPhoto: isPhotoType(contentType),
      categories: categoryNames.get(file.id)?.applied ?? [],
      status: getFileStatus({ ...file, signedAt, endedAt }, today),
      // Worked out when read, because most searches need the days of none of the files.
      get addedOn() {
        return getDay(createdAt, timeZone);
      },
      get signedOn() {
        return signedAt && getDay(signedAt, timeZone);
      },
      envelopeStatus: request?.status ?? null,
      signedCount: signing?.signedCount ?? 0,
      signerCount: signing?.signerCount ?? 0,
      signers: signers.get(file.id) ?? [],
    };
  });
};

const uploaders = alias(users, "uploaders");

/** Who a file is from: a bid is the vendor's, who has no account. */
const ADDED_BY = sql<string | null>`coalesce(${tenderInvites.vendorName}, ${uploaders.name})`;

const confirmers = alias(users, "confirmers");
const enders = alias(users, "enders");
