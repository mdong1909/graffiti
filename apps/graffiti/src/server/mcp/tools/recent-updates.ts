import { lineText } from "@graffiti/shared/lines/lineSentence.ts";
import { and, eq, inArray } from "drizzle-orm";
import { DateTime } from "luxon";
import { z } from "zod";

import { db } from "../../../../db/client";
import { feedPosts } from "../../../../db/schema/index";
import { findPosts, getPostCursor, parsePostCursor } from "../../../tools/feed/find-posts.server";
import type { FeedPostRecord } from "../../../tools/feed/find-posts.server";
import { issuesEvents } from "../../../tools/issues/events";
import { findIssues } from "../../../tools/issues/find-issues.server";
import type { IssueDetails } from "../../../tools/issues/find-issues.server";
import { hideEmails } from "../../../tools/issues/visible-issues.server";
import { getEstateTimeZone } from "../../team/get-estate-time-zone";
import type { AiReader } from "../ai-reader";
import { answerText, cutText, formatMoment, joinLines, toLink, toName } from "../write-answer";

export const ZRecentUpdatesInputSchema = z.object({
  since: z.iso
    .date()
    .optional()
    .describe("Only what happened on this day or later, as YYYY-MM-DD."),
  after: z
    .string()
    .max(100)
    .optional()
    .describe('The "after" value the last answer gave, for what happened before it.'),
});

const PER_PAGE = 20;
const COMMENTS = 5;
const COMMENT_LENGTH = 500;
const DESCRIPTION_LENGTH = 300;

export const recentUpdates = async (
  reader: AiReader,
  { since, after }: z.infer<typeof ZRecentUpdatesInputSchema>,
) => {
  const { connection, membership } = reader;
  const place = after === undefined ? undefined : parsePostCursor(after);

  if (place === null) {
    return answerText('That "after" isn\'t one that Graffiti gave. Ask without it.');
  }

  const [posts, timeZone] = await Promise.all([
    findPosts({ ...membership, userId: connection.userId }, { after: place, take: PER_PAGE }),
    getEstateTimeZone(membership.estateId),
  ]);
  const start = since ? DateTime.fromISO(since, { zone: timeZone }).toMillis() : 0;
  const shown = posts.filter(({ activeAt }) => activeAt >= start);
  const issuesOf = await findIssuesOf(reader, shown);
  const last = shown.at(-1);
  const hasMore = shown.length === PER_PAGE;

  return answerText(
    shown.length === 0 && (since ? `Nothing since ${since}.` : "Nothing has happened."),
    shown.length > 0 && "What happened, the latest first:",
    ...shown.map((post) => `\n${describePost(post, timeZone, issuesOf.get(post.id))}`),
    hasMore && last && `\nThere may be more. Ask again with after "${getPostCursor(last)}".`,
  );
};

/** The issue each post is about, as it is now, so that an AI needn't open them one by one. */
const findIssuesOf = async (
  { connection, membership, now }: AiReader,
  posts: ReadonlyArray<FeedPostRecord>,
) => {
  const rows = await db
    .select({
      postId: feedPosts.id,
      issueId: feedPosts.thingId,
    })
    .from(feedPosts)
    .where(
      and(
        eq(feedPosts.estateId, membership.estateId),
        eq(feedPosts.thingType, issuesEvents.thingType),
        inArray(
          feedPosts.id,
          posts.map(({ id }) => id),
        ),
      ),
    );
  const found = await findIssues({
    member: membership,
    viewerId: connection.userId,
    ids: rows.flatMap(({ issueId }) => issueId ?? []),
    now,
  });

  return new Map(
    rows.map(({ postId, issueId }) => [postId, found.find(({ id }) => id === issueId)]),
  );
};

const describePost = (post: FeedPostRecord, timeZone: string, issue: IssueDetails | undefined) => {
  const [latest] = post.events;
  const href = post.issue?.href ?? latest.href;
  const comments = post.comments.slice(-COMMENTS);

  return joinLines([
    post.issue
      ? `Issue: ${post.issue.title}${post.state ? ` (${post.state.label})` : ""}`
      : post.album && `${post.album}:`,
    issue &&
      [
        `owner: ${toName(issue.ownerName)}`,
        issue.dueOn && `due: ${issue.dueOn}${issue.isOverdue ? " (overdue)" : ""}`,
        issue.vendors.length > 0 && `vendors: ${issue.vendors.map(({ name }) => name).join(", ")}`,
      ]
        .filter(Boolean)
        .join("; "),
    issue?.description && `description: ${cutText(issue.description, DESCRIPTION_LENGTH)}`,
    ...post.events.map(
      ({ at, sentence, detail, title, actorName, actorVendor }) =>
        `${formatMoment(at, timeZone)}: ${hideEmails(
          lineText(sentence, {
            actor: `${toName(actorName)}${actorVendor ? ` (${actorVendor})` : ""}`,
            target: title,
          }),
        )}${detail ? `. ${hideEmails(detail)}` : ""}`,
    ),
    comments.length < post.comments.length &&
      `(${post.comments.length} comments, the last ${COMMENTS} here)`,
    ...comments.map(
      ({ at, authorName, authorVendor, text, fileNames }) =>
        `${formatMoment(at, timeZone)}, ${toName(authorName)}${
          authorVendor ? ` (${authorVendor})` : ""
        } wrote: ${cutText(text, COMMENT_LENGTH)}${
          fileNames.length > 0 ? ` (with ${fileNames.join(", ")})` : ""
        }`,
    ),
    href && toLink(href),
  ]);
};
