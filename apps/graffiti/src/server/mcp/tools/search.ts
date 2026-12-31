import { z } from "zod";

import { pageSize, tools } from "../../../shared/estate-search";
import { findPagesWithWords } from "../../../tools/files/find-pages-with-words.server";
import { splitWords } from "../../../tools/files/matches-words";
import { findCommentsWithWords } from "../../../tools/issues/find-comments-with-words.server";
import { formatIssuePath } from "../../../tools/issues/paths";
import { searchEstate } from "../../search/search-estate";
import { getEstateTimeZone } from "../../team/get-estate-time-zone";
import type { AiReader } from "../ai-reader";
import {
  answerText,
  cutText,
  describePage,
  formatMoment,
  joinLines,
  toLink,
} from "../write-answer";

export const ZSearchInputSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .describe(
      "One to three key words. Everything found has all of them, so fewer words find more.",
    ),
  type: z.enum(tools).optional().describe("Only this kind of record."),
  page: z.number().int().min(1).max(1000).default(1),
});

const MAX_COMMENTS = 10;
const COMMENT_LENGTH = 400;
const MAX_PAGES = 5;

export const search = async (
  { membership }: AiReader,
  { query, type, page }: z.infer<typeof ZSearchInputSchema>,
) => {
  const hasComments = page === 1 && (type === undefined || type === "Issues");
  const [{ hits, total }, comments, timeZone] = await Promise.all([
    searchEstate(membership, { query, tool: type, page }),
    hasComments ? findCommentsWithWords(membership, splitWords(query), MAX_COMMENTS) : [],
    getEstateTimeZone(membership.estateId),
  ]);

  const pages = await findPagesWithWords(membership.estateId, {
    fileIds: hits.flatMap(({ id, group }) => (group === "Files" ? id : [])),
    words: splitWords(query),
  });
  const matching = type === undefined ? total : null;

  return answerText(
    matching === null
      ? hits.length === 0 && "Nothing matches."
      : describePage({ page, perPage: pageSize, total: matching }),
    total === 0 &&
      comments.length === 0 &&
      "Try fewer or other words. Scanned files are found only by their name, description, vendor and tags.",
    ...hits.map(({ id, group, title, subtitle, status, href }) =>
      joinLines([
        `\n${group}: ${title}${status ? ` (${status.label})` : ""}`,
        // A vendor's line can be how to reach them.
        group !== "Vendors" && subtitle,
        group === "Files" && describePages(pages.get(id)),
        toLink(href),
      ]),
    ),
    comments.length > 0 && "\nComments on issues, the latest first:",
    ...comments.map(({ number, title, author, text, at }) =>
      joinLines([
        `\nIssue ${number}: ${title}`,
        `${author}, ${formatMoment(at.getTime(), timeZone)}: ${cutText(text, COMMENT_LENGTH)}`,
        toLink(formatIssuePath(number)),
      ]),
    ),
  );
};

const describePages = (pages: ReadonlyArray<number> = []) =>
  pages.length > 0 &&
  `best pages: ${pages.slice(0, MAX_PAGES).join(", ")}${pages.length > MAX_PAGES ? " and more" : ""}`;
