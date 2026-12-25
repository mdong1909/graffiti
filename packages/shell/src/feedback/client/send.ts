import type {
  FeedbackContext,
  FeedbackDevice,
  FeedbackPage,
  FeedbackReport,
} from "@graffiti/shared/feedback/feedback.ts";

import { recentFailures } from "../../errors/index.ts";
import { currentBuild, recentConsoleErrors, recentPages } from "./context.ts";
import type { FeedbackContextPart, FeedbackDraft } from "./draft.ts";

/** What "Sent with it" lists, read when the composer opens, before the sender takes parts off. */
export type FeedbackGathered = {
  device: FeedbackDevice | null;
  page: FeedbackPage;
  trail: ReadonlyArray<FeedbackPage>;
  failures: FeedbackContext["failures"];
  consoleErrors: ReadonlyArray<string>;
  build: FeedbackContext["build"] | null;
  demo: boolean;
};

/** Reads what's sent with it from this tab, now. */
export function gather(
  device: FeedbackDevice | null,
  page: FeedbackPage,
  demo: boolean,
): FeedbackGathered {
  return {
    device,
    page,
    trail: recentPages(page.path),
    failures: recentFailures().map(({ reference, where, status, message, at }) => ({
      reference,
      where: where.slice(0, 200),
      status,
      message: message.slice(0, 500),
      at,
    })),
    consoleErrors: recentConsoleErrors(),
    build: currentBuild(),
    demo,
  };
}

/** The mutation's input: the draft's words and what the sender left in "Sent with it". */
export function sendInput(
  id: string,
  draft: FeedbackDraft,
  gathered: FeedbackGathered,
): FeedbackReport {
  const kept = (part: FeedbackContextPart) => !draft.removed.includes(part);
  const context: FeedbackContext = {};
  if (kept("device") && gathered.device) {
    context.device = gathered.device;
  }
  if (kept("trail") && gathered.trail.length > 0) {
    context.trail = [...gathered.trail];
  }
  // The failure being reported stays attached even when the other errors are taken off.
  const reported = (gathered.failures ?? []).filter(
    (failure) => draft.report?.reference && failure.reference === draft.report.reference,
  );
  const failures = kept("errors") ? (gathered.failures ?? []) : reported;
  if (failures.length > 0) {
    context.failures = failures;
  } else if (draft.report) {
    context.failures = [
      {
        reference: draft.report.reference,
        where: draft.report.where,
        status: null,
        message: "",
        at: Date.now(),
      },
    ];
  }
  if (kept("errors") && gathered.consoleErrors.length > 0) {
    context.consoleErrors = [...gathered.consoleErrors];
  }
  if (kept("build")) {
    if (gathered.build) {
      context.build = gathered.build;
    }
    context.demo = gathered.demo;
  }
  return {
    id,
    kind: draft.kind,
    message: draft.message.trim(),
    page: kept("page") ? gathered.page : null,
    section: draft.section,
    context,
    sameAs: [...draft.sameAs],
    fileCount: draft.shots.length + draft.files.length,
  };
}
