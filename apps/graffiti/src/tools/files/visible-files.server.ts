import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { and, eq, exists, isNull, or, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

import { db } from "../../../db/client";
import { files, issueFiles, issues } from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { isVisibleIssue } from "../issues/visible-issues.server";

/**
 * Matches the files a member may see: all of the estate's, or for a contractor the ones their vendor uploaded and the
 * ones on issues shared with it. Never a bid, and nothing in the trash. Whoever sees the estate's files still leaves
 * out the trash themselves.
 */
export const isVisibleFile = (member: ActiveMembership): SQL => {
  if (hasPermission(member, "files.view")) {
    return eq(files.estateId, member.estateId);
  }

  if (!hasPermission(member, "files.viewShared") || member.vendorId === null) {
    return sql`false`;
  }

  return sql`(${and(
    eq(files.estateId, member.estateId),
    isNull(files.deletedAt),
    isNull(files.bidId),
    or(
      eq(files.uploadedByVendorId, member.vendorId),
      exists(
        db
          .select({
            id: issueFiles.fileId,
          })
          .from(issueFiles)
          .innerJoin(issues, eq(issues.id, issueFiles.issueId))
          .where(and(eq(issueFiles.fileId, files.id), isVisibleIssue(member))),
      ),
    ),
  )})`;
};

/**
 * Matches the files a member may put on an issue. A contractor only adds their vendor's own: one of the estate's would
 * reach whoever else sees that issue, and stay with them once the issue it came from is no longer shared.
 */
export const isAttachableFile = (member: ActiveMembership): SQL => {
  const isLive = isNull(files.deletedAt);

  return hasPermission(member, "issues.update")
    ? sql`(${and(isVisibleFile(member), isLive)})`
    : sql`(${and(isVisibleFile(member), isLive, eq(files.uploadedByVendorId, sql`${member.vendorId}`))})`;
};
