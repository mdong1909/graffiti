import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { DateTime } from "luxon";

import { hideEmails } from "../../tools/issues/visible-issues.server";
import type { AiAnswer } from "./ai-reader";

export const answerText = (
  ...parts: ReadonlyArray<string | false | null | undefined>
): AiAnswer => ({
  content: [{ type: "text", text: joinLines(parts) }],
});

export const joinLines = (parts: ReadonlyArray<string | false | null | undefined>) =>
  parts.filter((part) => typeof part === "string" && part !== "").join("\n");

/** The whole address of a page, so that the person can open what an answer is based on. */
export const toLink = (path: string) => `${getAppUrl()}${path}`;

/** A person's name. One who never gave a name goes by their email in the app, which no AI gets. */
export const toName = (name: string | null) => hideEmails(name || "Someone");

export const formatMoment = (at: number, timeZone: string) =>
  DateTime.fromMillis(at, { zone: timeZone }).toFormat("yyyy-MM-dd HH:mm");

/** Which part of a long list this is, and how to get the next. */
export const describePage = ({
  page,
  perPage,
  total,
}: {
  page: number;
  perPage: number;
  total: number;
}) => {
  if (total === 0) {
    return "Nothing matches.";
  }

  const first = (page - 1) * perPage + 1;

  if (first > total) {
    return `There is no page ${page}: ${total} in all, ${perPage} to a page.`;
  }

  const last = Math.min(total, page * perPage);
  const more = last < total ? ` Ask for page ${page + 1} to see more.` : "";

  return `${first} to ${last} of ${total}.${more}`;
};

export const cutText = (text: string, length: number) =>
  text.length <= length ? text : `${text.slice(0, length).trimEnd()}… (cut short)`;
