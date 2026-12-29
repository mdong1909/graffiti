import { SEE_ISSUES } from "@graffiti/shared/constants/permissions.ts";
import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { z } from "zod";

import { defineEvent, defineToolEvents } from "../define-events";
import { issuesEvents } from "./events";

const { kinds } = issuesEvents;

const ZIssueSchema = z.object({
  title: z.string(),
});

/** What the bell says about issues. */
export const issuesNotifications = defineToolEvents({
  // Which issues is asked again as the bell is read.
  permission: SEE_ISSUES,
  thingType: issuesEvents.thingType,
  kinds: {
    "issues.opened": defineEvent(ZIssueSchema, () => ({
      sentence: `${LINE_ACTOR} opened ${LINE_TARGET} for you`,
    })),
    "issues.assigned": defineEvent(ZIssueSchema, () => ({
      sentence: `${LINE_ACTOR} gave you ${LINE_TARGET}`,
    })),
    "issues.inherited": defineEvent(ZIssueSchema, () => ({
      sentence: `${LINE_TARGET} is yours now, because its owner left`,
    })),
    // What was said is read from the comment, so an edit shows and a deleted one leaves nothing here.
    "issues.commented": defineEvent(ZIssueSchema, () => ({
      sentence: `${LINE_ACTOR} commented on ${LINE_TARGET}`,
    })),
    "issues.mentioned": defineEvent(ZIssueSchema, () => ({
      sentence: `${LINE_ACTOR} mentioned you on ${LINE_TARGET}`,
    })),
    "issues.shared": defineEvent(ZIssueSchema, () => ({
      sentence: `${LINE_ACTOR} shared ${LINE_TARGET} with you`,
    })),
    "issues.started": kinds["issues.started"],
    "issues.paused": kinds["issues.paused"],
    "issues.finished": kinds["issues.finished"],
    "issues.reopened": kinds["issues.reopened"],
    "issues.signingRefused": kinds["issues.signingRefused"],
    "issues.signingCancelled": kinds["issues.signingCancelled"],
    "issues.signed": kinds["issues.signed"],
    "issues.biddingEnded": kinds["issues.biddingEnded"],
    "issues.quiet": kinds["issues.quiet"],
  },
});
