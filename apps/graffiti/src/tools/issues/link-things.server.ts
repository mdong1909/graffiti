import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  files,
  issueFiles,
  issues,
  issueTenders,
  issueVendors,
  tenders,
} from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { RECORDING_TIME } from "../../server/events/recording-time";
import { findOrCreateVendor, lockVendorNames } from "../vendors/find-or-create-vendor.server";
import { lockIssue } from "./change-issue.server";
import { markRead } from "./insert-issue.server";
import { requireIssuesTeam } from "./require-issues-team.server";
import type {
  AddIssueVendorInput,
  IssueFileInput,
  IssueTenderInput,
  RemoveIssueVendorInput,
} from "./schema";

/** Puts a file the estate has on an issue, a contract or not. One signed before this closes nothing. */
export const linkFile = async (userId: number, { id, fileId }: IssueFileInput) =>
  await link(userId, id, async (tx, estateId) => {
    const [file] = await tx
      .select({
        name: files.name,
      })
      .from(files)
      .where(and(eq(files.id, fileId), eq(files.estateId, estateId), isNull(files.deletedAt)));

    if (!file) {
      throw notFound("File not found");
    }

    const added = await tx
      .insert(issueFiles)
      .values({
        issueId: id,
        fileId,
        createdAt: RECORDING_TIME,
      })
      .onConflictDoNothing()
      .returning();

    return added.length > 0 ? file.name : null;
  });

/** Takes a file off an issue. The file stays in Files. */
export const unlinkFile = async (userId: number, { id, fileId }: IssueFileInput) =>
  await unlink(userId, id, async (tx) => {
    await tx
      .delete(issueFiles)
      .where(and(eq(issueFiles.issueId, id), eq(issueFiles.fileId, fileId)));
  });

export const linkTender = async (userId: number, { id, tenderId }: IssueTenderInput) =>
  await link(userId, id, async (tx, estateId) => {
    const [tender] = await tx
      .select({
        title: tenders.title,
      })
      .from(tenders)
      .where(and(eq(tenders.id, tenderId), eq(tenders.estateId, estateId)));

    if (!tender) {
      throw notFound("Tender not found");
    }

    const added = await tx
      .insert(issueTenders)
      .values({
        issueId: id,
        tenderId,
        createdAt: RECORDING_TIME,
      })
      .onConflictDoNothing()
      .returning();

    return added.length > 0 ? tender.title : null;
  });

export const unlinkTender = async (userId: number, { id, tenderId }: IssueTenderInput) =>
  await unlink(userId, id, async (tx) => {
    await tx
      .delete(issueTenders)
      .where(and(eq(issueTenders.issueId, id), eq(issueTenders.tenderId, tenderId)));
  });

/** Says a vendor is involved. The vendor is made when there is none with that name. */
export const linkVendor = async (userId: number, { id, vendor }: AddIssueVendorInput) =>
  await link(
    userId,
    id,
    async (tx, estateId) => {
      const added = await tx
        .insert(issueVendors)
        .values({
          issueId: id,
          vendorId: await findOrCreateVendor(tx, estateId, vendor),
          createdAt: RECORDING_TIME,
        })
        .onConflictDoNothing()
        .returning();

      return added.length > 0 ? vendor : null;
    },
    // Before the issue, as when a contract on it is sealed. The other way round, the two could stop each other.
    lockVendorNames,
  );

export const unlinkVendor = async (userId: number, { id, vendorId }: RemoveIssueVendorInput) =>
  await unlink(userId, id, async (tx) => {
    await tx
      .delete(issueVendors)
      .where(and(eq(issueVendors.issueId, id), eq(issueVendors.vendorId, vendorId)));
  });

/** `add` answers with the name of what it linked, or null when the issue had it already. */
const link = async (
  userId: number,
  id: string,
  add: (tx: Tx, estateId: number) => Promise<string | null>,
  lockFirst?: (tx: Tx, estateId: number) => Promise<void>,
) => {
  const estateId = await requireIssuesTeam(userId, "issues.update");

  await db.transaction(async (tx) => {
    await lockFirst?.(tx, estateId);

    const { title } = await lockIssue(tx, estateId, id);
    const now = new Date();
    const linked = await add(tx, estateId);

    if (linked === null) {
      return;
    }

    await tx
      .update(issues)
      .set({
        lastUpdateAt: now,
      })
      .where(eq(issues.id, id));
    await markRead(tx, userId, [id], now);
    await recordEvent(tx, {
      kind: "issues.linked",
      estateId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title,
        linked,
      },
    });
  });

  return id;
};

const unlink = async (userId: number, id: string, remove: (tx: Tx) => Promise<void>) => {
  const estateId = await requireIssuesTeam(userId, "issues.update");

  await db.transaction(async (tx) => {
    await lockIssue(tx, estateId, id);
    await remove(tx);
  });

  return id;
};

const notFound = (message: string) =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message,
  });
