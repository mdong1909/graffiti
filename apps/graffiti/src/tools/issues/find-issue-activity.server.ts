import { isPhotoType } from "@graffiti/shared/files/file-types.ts";
import { lineText } from "@graffiti/shared/lines/lineSentence.ts";
import { and, asc, desc, eq, inArray, isNull, notInArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";

import { db } from "../../../db/client";
import {
  estateMembers,
  events,
  files,
  fileVersions,
  issueComments,
  issueFiles,
  issues,
  users,
  vendors,
} from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { findEventKind } from "../events";
import { isVisibleFile } from "../files/visible-files.server";
import { findCommentTexts } from "./comment-texts.server";
import { issuesEvents } from "./events";
import { findIssueContracts, findIssueTenders } from "./find-issue-links.server";
import { findSharedVendors } from "./find-shared-vendors.server";
import { findLinkedEvents } from "./linked-events.server";
import { findMentions } from "./references.server";
import { isSharedEvent } from "./shared-events.server";
import { hideEmails, seesWholeIssue } from "./visible-issues.server";

type FindIssueActivityOptions = {
  /** What the person asking is, for how much of it they may see. */
  member: ActiveMembership;
  issueId: string;
  /** The estate's. */
  timeZone: string;
  /** May read what deleted and edited comments said. */
  canErase: boolean;
  viewer: {
    id: number;
    canSend: boolean;
  };
};

/**
 * What people said about an issue and what happened to it, the latest first, with its files. A contractor gets nothing
 * of its tenders, bids, signing or other vendors.
 */
export const findIssueActivity = async ({
  member,
  issueId,
  timeZone,
  canErase,
  viewer,
}: FindIssueActivityOptions) => {
  const { estateId } = member;
  const seesAll = seesWholeIssue(member);
  const nameOf = (name: string | null, email: string | null) =>
    seesAll ? name || email : hideEmails(name || email || "");
  const [sharedVendors, comments, happened, linked, attached, tenders, mentionedIn] =
    await Promise.all([
      findSharedVendors([issueId]),
      db
        .select({
          comment: issueComments,
          authorName: users.name,
          authorEmail: users.email,
          deleterName: deleters.name,
          deleterEmail: deleters.email,
          byVendor: vendors.name,
        })
        .from(issueComments)
        .innerJoin(issues, eq(issues.id, issueComments.issueId))
        .innerJoin(users, eq(users.id, issueComments.authorId))
        .leftJoin(deleters, eq(deleters.id, issueComments.deletedById))
        .leftJoin(
          estateMembers,
          and(
            eq(estateMembers.userId, issueComments.authorId),
            eq(estateMembers.estateId, issues.estateId),
          ),
        )
        .leftJoin(vendors, eq(vendors.id, estateMembers.vendorId))
        .where(and(eq(issueComments.issueId, issueId), eq(issues.estateId, estateId))),
      db
        .select({
          event: events,
          byVendor: vendors.name,
        })
        .from(events)
        .leftJoin(
          estateMembers,
          and(
            eq(estateMembers.userId, events.actorId),
            eq(estateMembers.estateId, events.estateId),
          ),
        )
        .leftJoin(vendors, eq(vendors.id, estateMembers.vendorId))
        .where(
          and(
            eq(events.estateId, estateId),
            eq(events.thingType, issuesEvents.thingType),
            eq(events.thingId, issueId),
            // The comment itself is there, and the issue says how long it has been quiet.
            notInArray(events.kind, ["issues.commented", "issues.quiet"]),
            seesAll ? undefined : isSharedEvent(),
          ),
        ),
      seesAll ? findLinkedEvents(db, estateId, [issueId]) : [],
      findAttachedFiles(member, issueId),
      seesAll ? findIssueTenders({ estateId, issueId, timeZone }) : [],
      findMentions(member, issueId),
    ]);
  const sharedWith = sharedVendors.get(issueId)?.map(({ name }) => name) ?? [];
  // A contractor isn't told of a vendor who no longer sees it, as in its list of who does.
  const showVendor = (name: string | null) =>
    seesAll || (name !== null && sharedWith.includes(name)) ? name : null;
  const [texts, contracts] = await Promise.all([
    findCommentTexts(comments.map(({ comment }) => comment.id)),
    seesAll
      ? findIssueContracts({
          estateId,
          timeZone,
          viewer,
          files: attached,
        })
      : [],
  ]);

  const entries: Array<IssueEntry> = [
    ...comments.map(({ comment, authorName, authorEmail, deleterName, deleterEmail, byVendor }) => {
      const all = texts.get(comment.id) ?? [];
      const isDeleted = comment.deletedAt !== null;
      const isErased = comment.erasedAt !== null;

      return {
        id: comment.id,
        kind: "comment",
        at: comment.createdAt.getTime(),
        byId: comment.authorId,
        by: nameOf(authorName, authorEmail) || "",
        byVendor: showVendor(byVendor),
        text: isDeleted && !canErase ? "" : (all.at(-1) ?? ""),
        earlierTexts: canErase && !isErased ? all.slice(0, -1) : [],
        isEdited: comment.editedAt !== null,
        deletedBy: isDeleted ? nameOf(deleterName, deleterEmail) || "Someone" : null,
        isErased,
        files: isDeleted
          ? []
          : attached.flatMap(({ signedAt: _, ...file }) =>
              file.commentId === comment.id ? file : [],
            ),
      };
    }),
    ...[
      ...happened.map(({ event, byVendor }) => ({
        event,
        text: (seesAll ? readActivityText : readSharedText)(
          nameVendor(event, showVendor(byVendor)),
        ),
      })),
      ...linked.map(({ event }) => ({ event, text: readLinkedText(event) })),
    ].flatMap(({ event, text }) =>
      text
        ? {
            id: String(event.id),
            kind: event.kind,
            at: event.createdAt.getTime(),
            byId: event.actorId,
            by: nameOf(event.actorName, event.actorEmail) || "",
            byVendor: null,
            text,
            earlierTexts: [],
            isEdited: false,
            deletedBy: null,
            isErased: false,
            files: [],
          }
        : [],
    ),
  ];

  return {
    entries: entries.toSorted(
      (a, b) => b.at - a.at || b.id.localeCompare(a.id, "en", { numeric: true }),
    ),
    files: attached.map(({ signedAt: _, ...file }) => file),
    tenders,
    /** Which of the files are contracts, and how their signing stands. */
    contracts,
    /** The issues whose words name this one. */
    mentionedIn,
  };
};

export type IssueActivity = Awaited<ReturnType<typeof findIssueActivity>>;

type IssueEntry = {
  id: string;
  /** `comment`, or the kind of event it was. */
  kind: string;
  /** In ms since the epoch. */
  at: number;
  byId: number | null;
  by: string;
  /** Who they work for, on a contractor's comment. */
  byVendor: string | null;
  /** Empty for a deleted comment, unless the viewer may read it. */
  text: string;
  /** What an edited comment said before, for whoever may read it. */
  earlierTexts: Array<string>;
  isEdited: boolean;
  /** Null for one that's still there. */
  deletedBy: string | null;
  isErased: boolean;
  files: Array<IssueAttachment>;
};

type IssueAttachment = {
  /** The file's. */
  id: string;
  name: string;
  commentId: string | null;
  /** It came with a bid, which no contractor sees. */
  isBid: boolean;
  isPhoto: boolean;
  /** The version whose picture shows it, or null without one. */
  previewId: string | null;
};

type ActivityEvent = Pick<typeof events.$inferSelect, "kind" | "data" | "actorName" | "actorEmail">;

/** With who a contractor works for after their name. */
const nameVendor = (event: ActivityEvent, vendor: string | null) =>
  vendor === null
    ? event
    : { ...event, actorName: `${event.actorName || event.actorEmail} (${vendor})` };

/** An event as it reads on its own issue: "Casey Example finished it". Null when it can't be read. */
export const readActivityText = (event: ActivityEvent) => readEventText(event, "it");

/** The same for a contractor, who isn't shown an email address. */
export const readSharedText = (event: ActivityEvent) => {
  const text = readActivityText(event);

  return text && hideEmails(text);
};

/** An event of a tender or contract, as it reads on an issue that links it: by the name it had then. */
export const readLinkedText = (event: ActivityEvent) =>
  readEventText(event, ZTitledSchema.safeParse(event.data).data?.title ?? "it");

const ZTitledSchema = z.object({
  title: z.string(),
});

const readEventText = ({ kind, data, actorName, actorEmail }: ActivityEvent, target: string) => {
  const text = findEventKind(kind)?.definition.read(data);

  if (!text) {
    return null;
  }

  const sentence = lineText(text.sentence, {
    actor: actorName || actorEmail || "Someone",
    target,
  });

  return text.detail ? `${sentence}. ${text.detail}` : sentence;
};

/** The files on an issue that the member may see and that aren't in the trash, the last added first. */
const findAttachedFiles = async (
  member: ActiveMembership,
  issueId: string,
): Promise<Array<IssueAttachment & { signedAt: Date | null }>> => {
  const rows = await db
    .select({
      id: files.id,
      name: files.name,
      contentType: files.contentType,
      signedAt: files.signedAt,
      bidId: files.bidId,
      commentId: issueFiles.commentId,
    })
    .from(issueFiles)
    .innerJoin(files, eq(files.id, issueFiles.fileId))
    .where(and(eq(issueFiles.issueId, issueId), isVisibleFile(member), isNull(files.deletedAt)))
    .orderBy(desc(issueFiles.createdAt), asc(files.name));

  if (rows.length === 0) {
    return [];
  }

  const versions = await db
    .selectDistinctOn([fileVersions.fileId], {
      id: fileVersions.id,
      fileId: fileVersions.fileId,
      previewKey: fileVersions.previewKey,
    })
    .from(fileVersions)
    .where(
      inArray(
        fileVersions.fileId,
        rows.map(({ id }) => id),
      ),
    )
    .orderBy(fileVersions.fileId, desc(fileVersions.createdAt));

  return rows.map(({ id, name, contentType, signedAt, bidId, commentId }) => {
    const version = versions.find(({ fileId }) => fileId === id);

    return {
      id,
      name,
      signedAt,
      commentId,
      isBid: bidId !== null,
      isPhoto: isPhotoType(contentType),
      previewId: version?.previewKey ? version.id : null,
    };
  });
};

const deleters = alias(users, "deleters");
