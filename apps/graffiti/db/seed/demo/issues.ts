import type { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq } from "drizzle-orm";

import { createIssue, updateIssue } from "../../../src/tools/issues/change-issue.server";
import { commentOnIssue } from "../../../src/tools/issues/comments.server";
import { linkFile, linkVendor } from "../../../src/tools/issues/link-things.server";
import { db } from "../../client";
import { events, feedPostEvents, issueComments, issues } from "../../schema/index";
import { assertFound } from "../utils";
import type { Person } from "./people";

type IssueOptions = {
  title: string;
  description?: string;
  owner?: Person;
  dueOn?: string;
  tagIds?: Array<string>;
  status?: IssueStatus;
  vendor?: string;
  fileIds?: ReadonlyArray<string>;
};

export const openIssue = async (
  person: Person,
  { title, description, owner, dueOn, tagIds, status, vendor, fileIds = [] }: IssueOptions,
) => {
  const id = await createIssue(person.id, { title, description });

  await updateIssue(person.id, {
    id,
    ownerId: owner?.id,
    dueOn,
    categoryIds: tagIds,
    status,
  });

  if (vendor) {
    await linkVendor(person.id, { id, vendor });
  }

  for (const fileId of fileIds) {
    await linkFile(person.id, { id, fileId });
  }

  return id;
};

/** Writes an update to an issue, and gives its id for whoever changes it later. */
export const comment = async (
  person: Person,
  issueId: string,
  text: string,
  fileIds: Array<string> = [],
) => {
  await commentOnIssue(person.id, { id: issueId, text, fileIds });

  const [written] = await db
    .select({
      id: issueComments.id,
    })
    .from(issueComments)
    .where(and(eq(issueComments.issueId, issueId), eq(issueComments.authorId, person.id)))
    .orderBy(desc(issueComments.createdAt))
    .limit(1);

  return assertFound(written, "comment").id;
};

/** What people call an issue by. */
export const findNumber = async (issueId: string) => {
  const issue = await db.query.issues.findFirst({
    where: eq(issues.id, issueId),
  });

  return assertFound(issue, "issue").number;
};

/** The last post in the feed about something. What one person uploaded in a day shares one. */
export const findPostId = async (thingId: string) => {
  const [post] = await db
    .select({
      id: feedPostEvents.postId,
    })
    .from(feedPostEvents)
    .innerJoin(events, eq(events.id, feedPostEvents.eventId))
    .where(eq(events.thingId, thingId))
    .orderBy(desc(events.id))
    .limit(1);

  return assertFound(post, `post about ${thingId}`).id;
};
