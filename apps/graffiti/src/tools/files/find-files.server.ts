import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { DEFAULT_DOCUMENT_TIME_ZONE } from "@graffiti/shared/constants/time-zones.ts";
import { isPhotoType, PDF_TYPE } from "@graffiti/shared/files/file-types.ts";
import { FiledValueSetBy, FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { and, asc, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "../../../db/client";
import {
  fileVersions,
  files,
  estateGlobalSettings,
  estates,
  tenderBids,
  tenderInvites,
  tenders,
  users,
  vendors,
} from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { findFileEnvelopes } from "../esignature/documents/find-file-envelopes.server";
import type { FileEnvelopes } from "../esignature/documents/find-file-envelopes.server";
import { findFileSigners } from "../esignature/documents/find-file-signers.server";
import { findSigningProgress } from "../esignature/documents/find-signing-progress.server";
import { findFileIssues } from "../issues/find-file-issues.server";
import { isClosed } from "../tenders/is-closed.server";
import { findFileCategoryNames } from "./categories.server";
import { getDay } from "./file-status";
import { getTrashCutoff, getTrashEnd } from "./trash";
import { isVisibleFile } from "./visible-files.server";

const brokers = alias(vendors, "fileBrokers");

type FindRowsOptions = {
  /** What the person asking is, for which files they may see and how much of each. */
  member: ActiveMembership;
  /** Who is asking. A file in the trash is there for a manager and for whoever uploaded it, until its time is over. */
  viewer: {
    id: number;
    canManage: boolean;
  };
  /** Every one they may see, when left out. */
  ids?: ReadonlyArray<string>;
  now: Date;
};

type FindFilesOptions = FindRowsOptions & {
  viewer: {
    canSend: boolean;
    canSeeIssues: boolean;
  };
};

/** The files `viewer` may see, the last added first. */
const findRows = async ({ member, viewer, ids, now }: FindRowsOptions) => {
  const shownVersions = selectShownVersions(ids);

  return await db
    .select({
      file: files,
      pdfId: shownVersions.id,
      previewKey: shownVersions.previewKey,
      vendor: vendors.name,
      broker: brokers.name,
      addedBy: ADDED_BY,
      deletedBy: deleters.name,
      tenderId: tenders.id,
      closesAt: tenders.closesAt,
      // Null for a file that isn't a bid.
      isOpen: sql<boolean | null>`${isClosed}`,
      estateTimeZone: estateGlobalSettings.documentTimezone,
    })
    .from(files)
    .innerJoin(estates, eq(estates.id, files.estateId))
    .innerJoin(estateGlobalSettings, eq(estateGlobalSettings.id, estates.estateGlobalSettingsId))
    .innerJoin(shownVersions, eq(shownVersions.fileId, files.id))
    .innerJoin(uploaders, eq(uploaders.id, files.uploadedById))
    .leftJoin(brokers, eq(brokers.id, files.brokerId))
    .leftJoin(vendors, eq(vendors.id, files.vendorId))
    .leftJoin(tenderBids, eq(tenderBids.id, files.bidId))
    .leftJoin(tenderInvites, eq(tenderInvites.id, tenderBids.inviteId))
    .leftJoin(tenders, eq(tenders.id, tenderInvites.tenderId))
    .leftJoin(deleters, eq(deleters.id, files.deletedById))
    .where(
      and(
        isVisibleFile(member),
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
};

type FileRow = Awaited<ReturnType<typeof findRows>>[number];

/** What a post shows of a file, without the queries that only the rest of a file needs. */
export const findBriefFiles = async (options: FindRowsOptions) => {
  const { member } = options;
  const rows = await findRows(options);

  if (!hasPermission(member, "files.view")) {
    return rows.map((row) => describeForVendor(row, member));
  }

  const requests = await findFileEnvelopes(rows.map(({ file }) => file.id));

  return rows.map((row) => describeBriefly(row, requests.get(row.file.id)));
};

const describeBriefly = (row: FileRow, request: FileEnvelopes | undefined) => {
  const { file } = row;
  const timeZone = row.estateTimeZone ?? DEFAULT_DOCUMENT_TIME_ZONE;

  return {
    id: file.id,
    name: file.name,
    vendor: row.vendor,
    vendorId: file.vendorId,
    brokerId: file.brokerId,
    addedBy: row.addedBy,
    addedOn: getDay(file.createdAt, timeZone),
    signedOn: file.signedAt && getDay(file.signedAt, timeZone),
    deletedOn: file.deletedAt && getDay(file.deletedAt, timeZone),
    /** The version to show, a photo's too. */
    pdfId: row.pdfId,
    isPdf: file.contentType === PDF_TYPE,
    isPhoto: isPhotoType(file.contentType),
    /** There is a picture of its first page, at `formatPreviewPath(pdfId)`. */
    hasPreview: row.previewKey !== null,
    envelopeId: request?.envelopeId ?? null,
    envelopeStatus: request?.status ?? null,
    /** The requests before the last, the newest first. */
    earlierEnvelopeIds: request?.earlierIds ?? [],
    /** The tender it is a vendor's bid for. */
    tenderId: row.tenderId,
    /** When a bid opens, in ISO 8601. Null once it has, and for any other file. */
    lockedUntil: row.closesAt && !row.isOpen ? row.closesAt.toISOString() : null,
  };
};

/** What a contractor sees of a file: not that it is a contract, or that it's about another vendor. */
const describeForVendor = (row: FileRow, { vendorId }: ActiveMembership): BriefFile => {
  const file = describeBriefly(row, undefined);
  const isTheirs = file.vendorId === vendorId;

  return {
    ...file,
    vendor: isTheirs ? file.vendor : null,
    vendorId: isTheirs ? file.vendorId : null,
    brokerId: null,
    signedOn: null,
  };
};

export type BriefFile = ReturnType<typeof describeBriefly>;

/** The files a member may see, the last added first, with their days in the estate's time zone. */
export const findFiles = async ({ member, viewer, ids, now }: FindFilesOptions) => {
  const { estateId } = member;
  const seesAll = hasPermission(member, "files.view");
  const rows = await findRows({ member, viewer, ids, now });
  const fileIds = rows.map(({ file }) => file.id);
  const [requests, signers, categoryNames, issuesOf] = await Promise.all([
    seesAll ? findFileEnvelopes(fileIds) : new Map<string, never>(),
    seesAll ? findFileSigners(fileIds) : new Map<string, never>(),
    findFileCategoryNames(fileIds),
    viewer.canSeeIssues ? findFileIssues(member, fileIds) : new Map<string, never>(),
  ]);
  const progress = await findSigningProgress({
    envelopeIds: [...requests.values()].map(({ envelopeId }) => envelopeId),
    estateId,
    viewer,
  });
  const timeZone = rows.at(0)?.estateTimeZone ?? DEFAULT_DOCUMENT_TIME_ZONE;

  return rows.map((row) => {
    const { file, deletedBy } = row;
    const request = requests.get(file.id);
    const signing = request && progress.get(request.envelopeId);

    return {
      ...(seesAll ? describeBriefly(row, request) : describeForVendor(row, member)),
      /** What a person wrote. The AI's is only for search, which reads it on the server. */
      description: file.descriptionSetBy === FiledValueSetBy.AI ? "" : file.description,
      broker: seesAll ? row.broker : null,
      filingPattern: viewer.canManage ? file.filingPattern : null,
      example: viewer.canManage ? (categoryNames.get(file.id)?.example ?? null) : null,
      /** The names of the ones it is in. */
      categories: categoryNames.get(file.id)?.applied ?? [],
      /** The ones the AI isn't sure of, for whoever can say. */
      unsureCategories: (viewer.canManage && categoryNames.get(file.id)?.unsure) || [],
      /** The AI has read it, so having no category means that none fit. */
      areCategoriesChecked: file.categoriesCheckedAt !== null,
      deletedBy,
      /** The day the trash lets go of it. */
      goneOn: file.deletedAt && getDay(getTrashEnd(file.deletedAt), timeZone),
      canDelete:
        seesAll &&
        file.bidId === null &&
        file.signedAt === null &&
        !request?.wasSent &&
        (viewer.canManage || file.uploadedById === viewer.id),
      signedCount: signing?.signedCount ?? 0,
      signerCount: signing?.signerCount ?? 0,
      isYourTurn: signing?.isYourTurn ?? false,
      /** The names and emails of everyone ever asked to sign it, for search. */
      signers: signers.get(file.id) ?? [],
      /** The issues it is on, the newest first. */
      issues: issuesOf.get(file.id) ?? [],
    };
  });
};

/** The version of each file that people see: its newest signed one, else its newest upload. */
const selectShownVersions = (fileIds: ReadonlyArray<string> | undefined) =>
  db
    .selectDistinctOn([fileVersions.fileId], {
      id: fileVersions.id,
      fileId: fileVersions.fileId,
      previewKey: fileVersions.previewKey,
    })
    .from(fileVersions)
    .where(fileIds && inArray(fileVersions.fileId, [...fileIds]))
    .orderBy(
      fileVersions.fileId,
      desc(eq(fileVersions.kind, FileVersionKind.SIGNED)),
      desc(fileVersions.createdAt),
    )
    .as("shownVersions");

const uploaders = alias(users, "uploaders");

/** Who a file is from: a bid is the vendor's, who has no account. */
const ADDED_BY = sql<string | null>`coalesce(${tenderInvites.vendorName}, ${uploaders.name})`;

const deleters = alias(users, "deleters");
