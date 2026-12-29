import { CHANGE_ISSUES } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq, isNotNull, isNull } from "drizzle-orm";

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
import type { ActiveMembership } from "../../server/team/get-active-team";
import { isAttachableFile } from "../files/visible-files.server";
import { refuse } from "../vendors/change-vendor.server";
import { findOrCreateVendor, lockVendorNames } from "../vendors/find-or-create-vendor.server";
import { lockIssue } from "./change-issue.server";
import { markRead } from "./insert-issue.server";
import { requireIssuesMembership } from "./require-issues-team.server";
import type {
  AddIssueVendorInput,
  IssueFileInput,
  IssueTenderInput,
  IssueVendorInput,
} from "./schema";

/** Puts a file the person may see on an issue, a contract or not. One signed before this closes nothing. */
export const linkFile = async (userId: number, { id, fileId }: IssueFileInput) =>
  await link(
    await requireIssuesMembership(userId, CHANGE_ISSUES),
    userId,
    id,
    async (tx, member) => {
      const [file] = await tx
        .select({
          name: files.name,
          bidId: files.bidId,
        })
        .from(files)
        .where(and(eq(files.id, fileId), isAttachableFile(member)));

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

      return added.length > 0 ? { name: file.name, isFile: file.bidId === null } : null;
    },
  );

/** Takes a file off an issue. The file stays in Files. */
export const unlinkFile = async (userId: number, { id, fileId }: IssueFileInput) =>
  await unlink(userId, id, async (tx) => {
    await tx
      .delete(issueFiles)
      .where(and(eq(issueFiles.issueId, id), eq(issueFiles.fileId, fileId)));
  });

export const linkTender = async (userId: number, { id, tenderId }: IssueTenderInput) =>
  await link(
    await requireIssuesMembership(userId, "issues.update"),
    userId,
    id,
    async (tx, { estateId }) => {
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

      return added.length > 0 ? { name: tender.title } : null;
    },
  );

export const unlinkTender = async (userId: number, { id, tenderId }: IssueTenderInput) =>
  await unlink(userId, id, async (tx) => {
    await tx
      .delete(issueTenders)
      .where(and(eq(issueTenders.issueId, id), eq(issueTenders.tenderId, tenderId)));
  });

/** Says a vendor is involved. The vendor is made when there is none with that name. */
export const linkVendor = async (userId: number, { id, vendor }: AddIssueVendorInput) =>
  await link(
    await requireIssuesMembership(userId, "issues.update"),
    userId,
    id,
    async (tx, { estateId }) => {
      const added = await tx
        .insert(issueVendors)
        .values({
          issueId: id,
          vendorId: await findOrCreateVendor(tx, estateId, vendor),
          createdAt: RECORDING_TIME,
        })
        .onConflictDoNothing()
        .returning();

      return added.length > 0 ? { name: vendor } : null;
    },
    // Before the issue, as when a contract on it is sealed. The other way round, the two could stop each other.
    lockVendorNames,
  );

export const unlinkVendor = async (userId: number, { id, vendorId }: IssueVendorInput) =>
  await unlink(userId, id, async (tx) => {
    const isVendor = and(eq(issueVendors.issueId, id), eq(issueVendors.vendorId, vendorId));
    const [shared] = await tx
      .select()
      .from(issueVendors)
      .where(and(isVendor, isNotNull(issueVendors.sharedAt), isNull(issueVendors.unsharedAt)));

    // Taking the name off would hide the issue from them without saying so.
    if (shared) {
      throw refuse("This issue is shared with them. Stop sharing it first.");
    }

    await tx.delete(issueVendors).where(isVendor);
  });

type Linked = {
  name: string;
  /** What everyone who sees the issue may read of it: not a tender's name, a vendor's or a bid's. */
  isFile?: boolean;
};

/** `add` answers with what it linked, or null when the issue had it already. */
const link = async (
  member: ActiveMembership,
  userId: number,
  id: string,
  add: (tx: Tx, member: ActiveMembership) => Promise<Linked | null>,
  lockFirst?: (tx: Tx, estateId: number) => Promise<void>,
) => {
  const { estateId } = member;

  await db.transaction(async (tx) => {
    await lockFirst?.(tx, estateId);

    const { title } = await lockIssue(tx, member, id);
    const now = new Date();
    const linked = await add(tx, member);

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
        linked: linked.name,
        isFile: linked.isFile,
      },
    });
  });

  return id;
};

const unlink = async (userId: number, id: string, remove: (tx: Tx) => Promise<void>) => {
  const member = await requireIssuesMembership(userId, "issues.update");

  await db.transaction(async (tx) => {
    await lockIssue(tx, member, id);
    await remove(tx);
  });

  return id;
};

const notFound = (message: string) =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message,
  });
