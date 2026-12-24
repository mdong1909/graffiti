import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { and, asc, eq, gt, inArray, isNull, lte } from "drizzle-orm";

import { db } from "../../../db/client";
import { files, fileVersions } from "../../../db/schema/index";
import { hasActivePermission } from "../../server/team/get-active-team";
import {
  findDraftOfFile,
  isFileInRequest,
  takeFileOutOfDraft,
} from "../esignature/documents/file-requests.server";
import { discardWorkingCopies } from "../esignature/documents/working-copies.server";
import { lockFiles } from "./add-file.server";
import { requireFilesTeam } from "./require-files-team.server";
import { getTrashCutoff } from "./trash";

type TrashFileOptions = {
  user: {
    id: number;
    name: string | null;
    email: string;
  };
  id: string;
  requestMetadata: ApiRequestMetadata;
};

/**
 * Puts a file in the trash, and takes it out of the draft request it is in. `files.manage` allows it for any file and
 * `files.upload` for one's own. One that was signed or ever sent for signatures stays, for every role.
 */
export const trashFile = async ({ user, id, requestMetadata }: TrashFileOptions) => {
  const { teamId, isTheirs } = await findTrashScope(user.id);

  const file = await db.query.files.findFirst({
    where: and(eq(files.id, id), eq(files.teamId, teamId), isNull(files.deletedAt)),
    columns: {
      id: true,
    },
  });

  if (!file) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "File not found",
    });
  }

  const draft = await findDraftOfFile(id);

  const workingCopyId = await db.transaction(async (tx) => {
    // It locks the envelope, which comes before the file. What it did is undone if the file has to stay.
    const documentDataId =
      draft &&
      (await takeFileOutOfDraft(tx, {
        ...draft,
        user,
        requestMetadata,
      }));

    const [locked] = await lockFiles(tx, teamId, [id]);

    if (locked && (locked.signedAt !== null || (await isFileInRequest(tx, id)))) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "The file is signed or in a request for signatures",
        userMessage: "This file was sent for signatures, so it can’t be deleted.",
        statusCode: 409,
      });
    }

    const [deleted] = await tx
      .update(files)
      .set({
        deletedAt: new Date(),
        deletedById: user.id,
      })
      .where(and(eq(files.id, id), eq(files.teamId, teamId), isNull(files.deletedAt), isTheirs))
      .returning({
        id: files.id,
      });

    if (!deleted) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: "Not authorized to delete this file.",
      });
    }

    return documentDataId;
  });

  // Restoring the file doesn't bring its request back, so nothing needs the copy again.
  if (workingCopyId) {
    await discardWorkingCopies([workingCopyId]);
  }
};

/**
 * Takes a file back out of the trash, for whoever may delete it. One that isn't there is left as it is, and so is one
 * whose time is over: `emptyTrash` may have removed some of its PDFs already.
 */
export const restoreFile = async (userId: number, id: string) => {
  const { teamId, isTheirs } = await findTrashScope(userId);

  await db
    .update(files)
    .set({
      deletedAt: null,
      deletedById: null,
    })
    .where(
      and(
        eq(files.id, id),
        eq(files.teamId, teamId),
        gt(files.deletedAt, getTrashCutoff(new Date())),
        isTheirs,
      ),
    );
};

/** Which files someone may delete and put back: every one of the estate's, or the ones they uploaded. */
const findTrashScope = async (userId: number) => {
  const teamId = await requireFilesTeam(userId, "files.upload");
  const canManage = await hasActivePermission(userId, "files.manage");

  return {
    teamId,
    isTheirs: canManage ? undefined : eq(files.uploadedById, userId),
  };
};

/** Removes up to `limit` files whose time in the trash is over, and gives how many it did. */
export const emptyTrash = async (now: Date, limit: number) => {
  const isDue = lte(files.deletedAt, getTrashCutoff(now));

  const due = await db
    .select({
      id: files.id,
    })
    .from(files)
    .where(isDue)
    .orderBy(asc(files.deletedAt), asc(files.id))
    .limit(limit);

  for (const { id } of due) {
    await db.transaction(async (tx) => {
      // The lock keeps someone from putting it back while its PDFs go.
      const [locked] = await tx
        .select({
          id: files.id,
        })
        .from(files)
        .where(and(eq(files.id, id), isDue))
        .for("update");

      if (!locked) {
        return;
      }

      const versions = await tx.delete(fileVersions).where(eq(fileVersions.fileId, id)).returning({
        storageKey: fileVersions.storageKey,
      });

      await tx.delete(files).where(eq(files.id, id));

      const keys = versions.map(({ storageKey }) => storageKey);
      const shared = await tx
        .select({
          storageKey: fileVersions.storageKey,
        })
        .from(fileVersions)
        .where(inArray(fileVersions.storageKey, keys));
      const sharedKeys = new Set(shared.map(({ storageKey }) => storageKey));

      // Before the commit: if one fails, the file is still in the trash for the next run to try again.
      for (const key of keys.filter((storageKey) => !sharedKeys.has(storageKey))) {
        await getStorageProvider().deleteFile(key);
      }
    });
  }

  return due.length;
};
