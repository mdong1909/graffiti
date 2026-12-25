import { z } from "zod";

import { newShortId } from "../addresses.ts";

/**
 * What a feedback holds as it's sent, shared by every app's composer and the app that keeps the
 * board: the kinds, the limits, what's sent with it, and the report itself. Plain data, no React.
 */

export const FEEDBACK_KINDS = ["bug", "idea", "question", "praise"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

/** Kinds that suggest similar feedback to vote on as they're typed. */
export const SIMILAR_KINDS: ReadonlySet<FeedbackKind> = new Set(["bug", "idea"]);

/** Files on one feedback, screenshots included. */
export const MAX_FEEDBACK_FILES = 10;
/** Screenshots of the tab on one feedback. */
export const MAX_SCREENSHOTS = 4;
/** The largest file, in bytes. */
export const MAX_FEEDBACK_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_MESSAGE_LENGTH = 10_000;

/**
 * A feedback's id as it's read: six lowercase letters and digits, like `7k2m9q`. New ones are
 * short IDs (`newFeedbackId`), which leave out the look-alikes `l`, `1`, `o` and `0`; feedback
 * sent before then kept theirs, so reading accepts any of the 36 and old links still open.
 */
export const FEEDBACK_ID = /^[a-z0-9]{6}$/;

export function isFeedbackId(value: string): boolean {
  return FEEDBACK_ID.test(value);
}

/** A new feedback's id: a short ID from `@graffiti/shared/addresses.ts`, like `k7x2qm`. */
export function newFeedbackId(): string {
  return newShortId();
}

/** A page the app showed, as the composer saw it: its title and its path, hash included. */
export const feedbackPageSchema = z.object({
  title: z.string().max(200),
  path: z.string().max(2000),
});
export type FeedbackPage = z.infer<typeof feedbackPageSchema>;

/**
 * Device facts, each a short readable line ("Chrome 142.0.7444.59"), in the order the expanded
 * Device line lists them. Only what a support person needs: nothing that fingerprints (no
 * canvas, font, or audio probing, no IP address, no list of extensions). SECURITY.md lists them.
 */
export const DEVICE_FACTS = [
  ["browser", "Browser"],
  ["system", "System"],
  ["screen", "Screen"],
  ["window", "Window"],
  ["input", "Input"],
  ["appearance", "Appearance"],
  ["language", "Language"],
  ["network", "Network"],
  ["hardware", "Hardware"],
  ["openedAs", "Opened as"],
] as const;

export type DeviceFactId = (typeof DEVICE_FACTS)[number][0];

const fact = z.string().max(120);

export const deviceSchema = z.object({
  /** The one line the composer shows: "Chrome 142 on macOS 15, 1440×900 @2x, dark". */
  summary: fact,
  /** Desktop, tablet, or phone, for the device row's icon. */
  form: z.enum(["desktop", "tablet", "phone"]),
  facts: z.object({
    browser: fact.optional(),
    system: fact.optional(),
    screen: fact.optional(),
    window: fact.optional(),
    input: fact.optional(),
    appearance: fact.optional(),
    language: fact.optional(),
    network: fact.optional(),
    hardware: fact.optional(),
    openedAs: fact.optional(),
  }),
});
export type FeedbackDevice = z.infer<typeof deviceSchema>;

/** A failure an error screen showed in the sender's tab before they sent it. */
export const failureSchema = z.object({
  reference: z.string().max(40).nullable(),
  where: z.string().max(200),
  status: z.number().int().nullable(),
  message: z.string().max(500),
  at: z.number(),
});
export type FeedbackFailure = z.infer<typeof failureSchema>;

/** The deployed commit and when it was built. */
export const buildSchema = z.object({
  commit: z.string().max(64),
  builtAt: z.number().nullable(),
});
export type FeedbackBuild = z.infer<typeof buildSchema>;

/**
 * What's sent with a feedback. Every part is the sender's to remove, so each may be missing;
 * the composer leaves out what they took off.
 */
export const feedbackContextSchema = z.object({
  device: deviceSchema.optional(),
  /** The pages before this one, oldest first. */
  trail: z.array(feedbackPageSchema).max(3).optional(),
  failures: z.array(failureSchema).max(5).optional(),
  consoleErrors: z.array(z.string().max(500)).max(5).optional(),
  build: buildSchema.optional(),
  demo: z.boolean().optional(),
});
export type FeedbackContext = z.infer<typeof feedbackContextSchema>;

/** A stored context that no longer fits the schema reads as nothing, rather than failing. */
export function readFeedbackContext(value: unknown): FeedbackContext {
  const parsed = feedbackContextSchema.safeParse(value);
  return parsed.success ? parsed.data : {};
}

/**
 * What a composer sends, before its files: what the sender wrote and left in "Sent with it". An
 * app's `send` passes it to the app that keeps the board, which reads it with this schema.
 */
export const feedbackReportSchema = z.object({
  /**
   * The ID the composer made for it and keeps with the draft (`newFeedbackId`), so sending it again
   * after a failure can't send it twice. Without one, the board makes it.
   */
  id: z.string().regex(FEEDBACK_ID).optional(),
  kind: z.enum(FEEDBACK_KINDS),
  message: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
  /** The page it was sent from; null when the sender removed it. */
  page: feedbackPageSchema.nullable(),
  /** The section pointed at, by its anchor. */
  section: z.object({ anchor: z.string().max(200), title: z.string().max(200) }).nullable(),
  context: feedbackContextSchema,
  /** Similar feedback the sender said "Same for me" to before sending theirs. */
  sameAs: z.array(z.string().regex(FEEDBACK_ID)).max(3).default([]),
  /** How many files follow it, so whoever passes it on knows when it has them all. */
  fileCount: z.number().int().min(0).max(MAX_FEEDBACK_FILES).default(0),
});
export type FeedbackReport = z.infer<typeof feedbackReportSchema>;

/** Where a sent feedback went: its id, for its files, and its page on the board. */
export interface FeedbackReceipt {
  id: string;
  /** Its page, as an absolute URL or a path in the app; null when the sender has no page to open. */
  url: string | null;
}

/** A `FeedbackReceipt` from Graffiti's board, read by the app relaying it and by its page. */
export const feedbackReceiptSchema = z.object({
  id: z.string().max(40),
  // `//host` would leave the app.
  url: z.union([z.url(), z.string().regex(/^\/(?![/\\])/)]).nullable(),
});
