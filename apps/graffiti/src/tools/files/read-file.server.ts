import { readStoredBid } from "@graffiti/server/tenders/bid-storage.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { hasPermission, SEE_FILES } from "@graffiti/shared/constants/permissions.ts";
import { PDF_TYPE } from "@graffiti/shared/files/file-types.ts";
import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq, isNull, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import {
  fileVersions,
  files,
  estateMembers,
  tenderBids,
  tenderInvites,
  tenders,
} from "../../../db/schema/index";
import { OLDEST_FIRST, ownActiveMembership } from "../../server/team/get-active-team";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { isClosed } from "../tenders/is-closed.server";
import { readTilePicture } from "./preview.server";
import { checkFilesPermission } from "./require-files-team.server";
import { isVisibleFile } from "./visible-files.server";

/**
 * One version of a file, or null when the person's team has none with that id. One in the trash doesn't open, and
 * neither does a bid until its tender has closed.
 */
export const readFileVersion = async (userId: number, versionId: string) => {
  const file = await findVersion(userId, versionId);

  if (file?.inviteId) {
    return {
      name: file.name,
      contentType: file.contentType,
      bytes: await readStoredBid(file.storageKey, file.inviteId),
    };
  }
  return file && (await readStored(file));
};

/**
 * The picture of one version, or only the part its tile shows. Null when it has none or the person's team has no such
 * version.
 */
export const readFilePreview = async (
  userId: number,
  versionId: string,
  { isForTile = false }: { isForTile?: boolean } = {},
) => {
  const version = await findVersion(userId, versionId);

  if (!version?.previewKey) {
    return null;
  }

  return isForTile
    ? await readTilePicture({
        previewKey: version.previewKey,
        isPhoto: version.contentType !== PDF_TYPE,
        isStillThere: async () => await isVersionThere(versionId),
      })
    : await getStorageProvider().getFile(version.previewKey);
};

/** False once its file is deleted for good. Waits for a deletion that has begun, which holds a lock on it. */
const isVersionThere = async (versionId: string) => {
  const found = await db
    .select({
      id: fileVersions.id,
    })
    .from(fileVersions)
    .where(eq(fileVersions.id, versionId))
    .for("key share");

  return found.length > 0;
};

/**
 * A version of one of the files of the person's team, or null. The membership and the version are one query: a page asks
 * for many pictures, a request has one connection, and each query is another trip to the database.
 */
const findVersion = async (userId: number, versionId: string) => {
  const [found] = await db
    .select({
      member: {
        role: estateMembers.role,
        isAdmin: estateMembers.isAdmin,
        estateId: estateMembers.estateId,
        vendorId: estateMembers.vendorId,
      },
      version: {
        storageKey: fileVersions.storageKey,
        previewKey: fileVersions.previewKey,
      },
      file: {
        id: files.id,
        name: files.name,
        contentType: files.contentType,
      },
      inviteId: tenderBids.inviteId,
      // Null for a file that isn't a bid.
      isOpen: sql<boolean | null>`${isClosed}`,
    })
    .from(estateMembers)
    .leftJoin(fileVersions, eq(fileVersions.id, versionId))
    .leftJoin(
      files,
      and(
        eq(files.id, fileVersions.fileId),
        eq(files.estateId, estateMembers.estateId),
        isNull(files.deletedAt),
      ),
    )
    .leftJoin(tenderBids, eq(tenderBids.id, files.bidId))
    .leftJoin(tenderInvites, eq(tenderInvites.id, tenderBids.inviteId))
    .leftJoin(tenders, eq(tenders.id, tenderInvites.tenderId))
    .where(ownActiveMembership(userId))
    .orderBy(...OLDEST_FIRST)
    .limit(1);

  const member = checkFilesPermission(found?.member, SEE_FILES);
  const { file, version, inviteId, isOpen } = found;

  // The version alone may be another team's, or in the trash.
  if (!file || !version || (inviteId !== null && !isOpen)) {
    return null;
  }

  // Only a contractor needs the second query.
  if (!hasPermission(member, "files.view") && !(await canSeeFile(member, file.id))) {
    return null;
  }

  return {
    ...version,
    ...file,
    inviteId,
  };
};

const canSeeFile = async (member: ActiveMembership, fileId: string) => {
  const found = await db
    .select({
      id: files.id,
    })
    .from(files)
    .where(and(eq(files.id, fileId), isVisibleFile(member)));

  return found.length > 0;
};

/** The newest upload of a team's PDF, signed or not, or null when the team has no such file, or it is a photo or a bid. */
export const readUploadedPdf = async (estateId: number, fileId: string) => {
  const [file] = await db
    .select({
      storageKey: fileVersions.storageKey,
      name: files.name,
      contentType: files.contentType,
    })
    .from(fileVersions)
    .innerJoin(files, eq(files.id, fileVersions.fileId))
    .where(
      and(
        eq(files.id, fileId),
        eq(files.estateId, estateId),
        eq(files.contentType, PDF_TYPE),
        isNull(files.bidId),
        isNull(files.deletedAt),
        eq(fileVersions.kind, FileVersionKind.UPLOADED),
      ),
    )
    .orderBy(desc(fileVersions.createdAt))
    .limit(1);

  return file ? await readStored(file) : null;
};

type StoredFile = {
  storageKey: string;
  name: string;
  contentType: string;
};

const readStored = async ({ storageKey, name, contentType }: StoredFile) => {
  const bytes = await getStorageProvider().getFile(storageKey);

  if (!bytes) {
    throw new Error(`${storageKey} is not in storage.`);
  }

  return {
    name,
    contentType,
    bytes,
  };
};
