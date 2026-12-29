import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { DEFAULT_DOCUMENT_TIME_ZONE } from "@graffiti/shared/constants/time-zones.ts";
import { isPhotoType } from "@graffiti/shared/files/file-types.ts";
import type { FiledValueSetBy } from "@graffiti/shared/records/enums.ts";
import type { TagTerm } from "@graffiti/shared/tags/vocabulary.ts";
import { and, asc, desc, eq, exists, isNull, sql, inArray, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "../../../db/client";
import {
  fileVersions,
  fileCategories,
  envelopeItems,
  recipients,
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
import { findFileSigners } from "../esignature/documents/find-file-signers.server";
import { findSigningProgress } from "../esignature/documents/find-signing-progress.server";
import { findFileCategoryNames } from "./categories.server";
import { getDay } from "./file-status";
import type { SearchedFile } from "./views";
import { isVisibleFile } from "./visible-files.server";

/**
 * The files outside the trash that a member may see, the last added first, with only what a search reads and shows of them. The rest
 * of what `findFiles` answers with is most of its work, and a search runs on every pause in typing. A contractor's search
 * knows nothing of signing, other vendors or a tag's other names, or what it finds would give them away.
 */
export const findSearchedFiles = async (
  member: ActiveMembership,
  /** Set by the estate-wide search, which leaves out every bid, opened or not: bids are read in their tender. */
  candidates?: {
    /** For each tag asked for, the ids it can be. */
    selected: Array<Array<string>>;
    word: string | undefined;
    inside: Array<string>;
    tags: Array<string>;
  },
): Promise<Array<FoundRow>> => {
  const { estateId } = member;
  const seesAll = hasPermission(member, "files.view");
  const word = candidates?.word;
  const filter = candidates?.selected.length
    ? and(...candidates.selected.map(tagged))
    : word && candidates
      ? or(
          sql`strpos(lower(concat_ws(' ',${files.name},${files.description},${vendors.name},${uploaders.name})),${word})>0`,
          tagged(candidates.tags),
          sql`${files.id} = any(array(select jsonb_array_elements_text(${JSON.stringify(candidates.inside)}::jsonb)))`,
          inArray(
            files.id,
            db
              .select({
                id: envelopeItems.fileId,
              })
              .from(envelopeItems)
              .innerJoin(recipients, eq(recipients.envelopeId, envelopeItems.envelopeId))
              .where(
                sql`strpos(lower(concat_ws(' ',${recipients.name},${recipients.email})),${word})>0`,
              ),
          ),
        )
      : undefined;
  const rows = await db
    .select({
      id: files.id,
      name: files.name,
      description: files.description,
      descriptionSetBy: files.descriptionSetBy,
      contentType: files.contentType,
      createdAt: files.createdAt,
      signedAt: files.signedAt,
      vendor: vendors.name,
      vendorId: files.vendorId,
      addedBy: ADDED_BY,
      estateTimeZone: estateGlobalSettings.documentTimezone,
    })
    .from(files)
    .innerJoin(estates, eq(estates.id, files.estateId))
    .innerJoin(estateGlobalSettings, eq(estateGlobalSettings.id, estates.estateGlobalSettingsId))
    .innerJoin(uploaders, eq(uploaders.id, files.uploadedById))
    .leftJoin(vendors, eq(vendors.id, files.vendorId))
    .leftJoin(tenderBids, eq(tenderBids.id, files.bidId))
    .leftJoin(tenderInvites, eq(tenderInvites.id, tenderBids.inviteId))
    .leftJoin(tenders, eq(tenders.id, tenderInvites.tenderId))
    .where(
      and(
        isVisibleFile(member),
        isNull(files.deletedAt),
        candidates ? isNull(files.bidId) : undefined,
        filter,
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

  if (!rows.length) {
    return [];
  }
  const fileIds =
    rows.length < 10_000
      ? rows.map((row) => row.id)
      : db
          .select({
            id: files.id,
          })
          .from(files)
          .where(
            and(
              isVisibleFile(member),
              isNull(files.deletedAt),
              candidates ? isNull(files.bidId) : undefined,
            ),
          );
  const [requests, signers, categoryNames] = await Promise.all([
    seesAll ? findFileEnvelopes(fileIds) : new Map<string, never>(),
    seesAll ? findFileSigners(fileIds) : new Map<string, never>(),
    findFileCategoryNames(fileIds),
  ]);
  // How many have signed says something only while a request is out.
  const progress = await findSigningProgress({
    envelopeIds: [...requests.values()].flatMap(({ status, envelopeId }) =>
      status === "PENDING" ? [envelopeId] : [],
    ),
    estateId,
    viewer: null,
  });
  const timeZone = rows.at(0)?.estateTimeZone ?? DEFAULT_DOCUMENT_TIME_ZONE;

  return rows.map(({ contentType, createdAt, estateTimeZone: _, vendorId, signedAt, ...file }) => {
    const request = requests.get(file.id);
    const categories = categoryNames.get(file.id)?.applied ?? [];
    const signing = request && progress.get(request.envelopeId);

    return {
      ...file,
      vendor: seesAll || vendorId === member.vendorId ? file.vendor : null,
      isPhoto: isPhotoType(contentType),
      tags: seesAll
        ? (categoryNames.get(file.id)?.terms ?? [])
        : categories.map((name) => ({ name })),
      categories,
      // Worked out when read, because most searches need the days of none of the files.
      get addedOn() {
        return getDay(createdAt, timeZone);
      },
      get signedOn() {
        return seesAll && signedAt ? getDay(signedAt, timeZone) : null;
      },
      envelopeStatus: request?.status ?? null,
      signedCount: signing?.signedCount ?? 0,
      signerCount: signing?.signerCount ?? 0,
      signers: signers.get(file.id) ?? [],
    };
  });
};

type FoundRow = SearchedFile & {
  id: string;
  isPhoto: boolean;
  tags: Array<TagTerm>;
  /** The AI's description is matched and never shown. */
  descriptionSetBy: FiledValueSetBy | null;
};

const uploaders = alias(users, "uploaders");

/** Who a file is from: a bid is the vendor's, who has no account. */
const ADDED_BY = sql<string | null>`coalesce(${tenderInvites.vendorName}, ${uploaders.name})`;

const tagged = (ids: Array<string>) =>
  inArray(
    files.id,
    db
      .select({
        id: fileCategories.fileId,
      })
      .from(fileCategories)
      .where(and(eq(fileCategories.status, "APPLIED"), inArray(fileCategories.categoryId, ids))),
  );
