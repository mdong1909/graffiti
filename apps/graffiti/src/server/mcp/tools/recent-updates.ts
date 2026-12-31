import { lineText } from "@graffiti/shared/lines/lineSentence.ts";
import { DateTime } from "luxon";
import { z } from "zod";

import { findPosts, getPostCursor, parsePostCursor } from "../../../tools/feed/find-posts.server";
import type { FeedPostRecord } from "../../../tools/feed/find-posts.server";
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

export const recentUpdates = async (
  { connection, membership }: AiReader,
  { since, after }: z.infer<typeof ZRecentUpdatesInputSchema>,
) => {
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
  const last = shown.at(-1);
  const hasMore = shown.length === PER_PAGE;

  return answerText(
    shown.length === 0 && (since ? `Nothing since ${since}.` : "Nothing has happened."),
    shown.length > 0 && "What happened, the latest first:",
    ...shown.map((post) => `\n${describePost(post, timeZone)}`),
    hasMore && last && `\nThere may be more. Ask again with after "${getPostCursor(last)}".`,
  );
};

const describePost = (post: FeedPostRecord, timeZone: string) => {
  const [latest] = post.events;
  const href = post.issue?.href ?? latest.href;
  const comments = post.comments.slice(-COMMENTS);

  return joinLines([
    post.issue
      ? `Issue: ${post.issue.title}${post.state ? ` (${post.state.label})` : ""}`
      : post.album && `${post.album}:`,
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
