import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { z } from "zod";

import { defineEvent, defineToolEvents } from "../define-events";

const ZIssueEventSchema = z.object({
  title: z.string(),
});

/** Its words aren't here, because an event can never be deleted and a comment can. */
const ZCommentEventSchema = ZIssueEventSchema.extend({
  commentId: z.string(),
});

const ZSigningClosureSchema = ZIssueEventSchema.extend({
  contract: z.string(),
});

const ZBiddingEndedSchema = ZIssueEventSchema.extend({
  tenderId: z.string(),
  tender: z.string(),
});

const ZSharingEventSchema = ZIssueEventSchema.extend({
  vendorId: z.string(),
  vendor: z.string(),
});

export const issuesEvents = defineToolEvents({
  permission: "issues.view",
  thingType: "issue",
  kinds: {
    "issues.opened": defineEvent(ZIssueEventSchema, () => ({
      sentence: `${LINE_ACTOR} opened ${LINE_TARGET}`,
    })),
    "issues.commented": defineEvent(ZCommentEventSchema, () => ({
      sentence: `${LINE_ACTOR} updated ${LINE_TARGET}`,
    })),
    "issues.started": defineEvent(
      ZIssueEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} started on ${LINE_TARGET}`,
      }),
      { joining: { series: "status" } },
    ),
    "issues.paused": defineEvent(
      ZIssueEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} moved ${LINE_TARGET} back to To do`,
      }),
      { joining: { series: "status" } },
    ),
    "issues.finished": defineEvent(
      ZIssueEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} finished ${LINE_TARGET}`,
      }),
      { joining: { series: "status" } },
    ),
    "issues.reopened": defineEvent(
      ZIssueEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} reopened ${LINE_TARGET}`,
      }),
      { joining: { series: "status" } },
    ),
    "issues.assigned": defineEvent(
      ZIssueEventSchema.extend({ owner: z.string() }),
      ({ owner }) => ({
        sentence: `${LINE_ACTOR} gave ${LINE_TARGET} to someone else`,
        detail: `Now with ${owner}`,
      }),
      { joining: { series: "owner" } },
    ),
    "issues.taken": defineEvent(
      ZIssueEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} took ${LINE_TARGET}`,
      }),
      { joining: { series: "owner" } },
    ),
    "issues.linked": defineEvent(
      ZIssueEventSchema.extend({
        linked: z.string(),
        /** How many were linked just before it, which only home says in one line. */
        more: z.number().optional(),
        /** It is a file, which a contractor on the issue sees too. Left out for a tender, a vendor or a bid. */
        isFile: z.boolean().optional(),
      }),
      ({ linked, more = 0 }) => ({
        sentence: `${LINE_ACTOR} added ${linked}${more > 0 ? ` and ${more} more` : ""} to ${LINE_TARGET}`,
      }),
      {
        joining: {
          // A vendor reads of the files alone, so a tender linked after one can't take its line.
          alike: "isFile",
          join: (earlier, later) => ({
            ...later,
            more: (earlier.more ?? 0) + 1,
          }),
        },
      },
    ),
    // Who reads it is for the issue itself to say, and isn't news on home.
    "issues.shared": defineEvent(
      ZSharingEventSchema,
      ({ vendor }) => ({
        sentence: `${LINE_ACTOR} shared ${LINE_TARGET} with ${vendor}`,
      }),
      { isPosted: false },
    ),
    "issues.unshared": defineEvent(
      ZSharingEventSchema,
      ({ vendor }) => ({
        sentence: `${LINE_ACTOR} stopped sharing ${LINE_TARGET} with ${vendor}`,
      }),
      { isPosted: false },
    ),
    // As with sharing. A vendor on it isn't told of the estate's other projects.
    "issues.projectChanged": defineEvent(
      ZIssueEventSchema.extend({ project: z.string().nullable() }),
      ({ project }) => ({
        sentence: project
          ? `${LINE_ACTOR} moved ${LINE_TARGET} to the project ${project}`
          : `${LINE_ACTOR} took ${LINE_TARGET} out of its project`,
      }),
      { isPosted: false },
    ),
    "issues.signed": defineEvent(ZSigningClosureSchema, ({ contract }) => ({
      sentence: `Closed ${LINE_TARGET} because everyone signed ${contract}`,
    })),
    "issues.signingRefused": defineEvent(ZSigningClosureSchema, ({ contract }) => ({
      sentence: `Closed ${LINE_TARGET} because a signer refused to sign ${contract}`,
    })),
    "issues.signingCancelled": defineEvent(ZSigningClosureSchema, ({ contract }) => ({
      sentence: `Closed ${LINE_TARGET} because the signing request for ${contract} was cancelled`,
    })),
    "issues.biddingEnded": defineEvent(ZBiddingEndedSchema, ({ tender }) => ({
      sentence: `Closed ${LINE_TARGET} because bidding for ${tender} ended`,
    })),
    "issues.quiet": defineEvent(
      ZIssueEventSchema.extend({ days: z.number() }),
      ({ days }) => ({
        sentence: `Nobody has updated ${LINE_TARGET} for ${days} days`,
      }),
      { isPosted: false },
    ),
  },
});

export const SIGNING_CLOSURES = {
  "esignature.completed": "issues.signed",
  "esignature.refused": "issues.signingRefused",
  "esignature.cancelled": "issues.signingCancelled",
} as const;

/** What says that an issue moved, which counts as an update. */
export const PROGRESS_KINDS = [
  "issues.started",
  "issues.paused",
  "issues.finished",
  "issues.reopened",
  "issues.linked",
  "issues.biddingEnded",
  ...Object.values(SIGNING_CLOSURES),
] as const;

/** What a contractor reads of an issue shared with their vendor, besides the files put on it. */
export const SHARED_KINDS = [
  "issues.opened",
  "issues.started",
  "issues.paused",
  "issues.finished",
  "issues.reopened",
  "issues.assigned",
  "issues.taken",
] as const;

/** What tenders and signing report that moves an issue along, once it links what it's about. */
export const LINKED_PROGRESS_KINDS: ReadonlyArray<string> = [
  "tenders.opened",
  "tenders.invited",
  "tenders.bid",
  "tenders.declined",
  "esignature.sent",
  "esignature.signed",
  ...Object.keys(SIGNING_CLOSURES),
  "esignature.signerReplaced",
];

/** What to report when an issue's status changes. */
export const getStatusKind = (from: IssueStatus, to: IssueStatus) => {
  if (to === IssueStatus.DONE) {
    return "issues.finished";
  }

  if (from === IssueStatus.DONE) {
    return "issues.reopened";
  }

  return to === IssueStatus.DOING ? "issues.started" : "issues.paused";
};
