import type { ReactNode } from "react";

import type { FileUploadContext } from "../../upload/fileUploads.ts";
import type { FeedbackKind, FeedbackReceipt, FeedbackReport } from "../feedback.ts";

/**
 * What the app showing the composer supplies: its name and company for the composer's copy, and
 * how a report reaches the board. Graffiti sends through its own fate mutation; an outside app
 * sends to its own server, which passes the report on to Graffiti's.
 */
export interface FeedbackHost {
  /** The app's name, as its copy reads: "What would make Graffiti better?" */
  app: string;
  /** Who can read what's sent: "Anyone at Banana Inc can read it and reply." */
  company: string;
  /** Who reads what's sent, for an app without a board everyone can read. Replaces the line about `company`. */
  audience?: string | undefined;
  /** What happens once it's sent. The line about replies and the bell when left out. */
  sentNote?: string | undefined;
  /**
   * Sends the report: where it went, or why it wasn't sent, in words to show the sender. A
   * throw reads as "Couldn’t send it."
   */
  send: (report: FeedbackReport) => Promise<FeedbackReceipt | { error: string }>;
  /** Attaches one file to the sent report, as a `useFileUploads` send, screenshots first. */
  attach: (
    receipt: FeedbackReceipt,
    file: File,
    screenshot: boolean,
    context: FileUploadContext,
  ) => Promise<null>;
  /** Whether the page is the app's demo mode, sent with it. */
  demo?: boolean | undefined;
  /** Whether the page showing now is the browser's new tab page, for the device's Opened as. */
  newTab?: (() => boolean) | undefined;
  /** The page's own title from the tab's: without the app's name or an unread count. */
  pageTitle?: ((documentTitle: string) => string) | undefined;
  /**
   * Feedback like the one being typed, drawn under the composer, for the app that can find it
   * (Graffiti's board). Called once the message is long enough, for kinds in `SIMILAR_KINDS`.
   */
  similar?: ((kind: FeedbackKind, text: string) => ReactNode) | undefined;
}
