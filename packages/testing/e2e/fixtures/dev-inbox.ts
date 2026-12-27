import { readFileSync } from "node:fs";
import path from "node:path";

import { E2E_BASE_URL } from "./dev-server";

type DevInboxMessage = {
  id: string;
  subject: string;
  to: string;
};

const DEV_TRIGGER_TOKEN_PATH = path.join(
  import.meta.dirname,
  "../../../../apps/graffiti/.void/dev-trigger-token",
);

const DEV_INBOX_PATH = "/__void/inbox";

export const readDevTriggerToken = () => readFileSync(DEV_TRIGGER_TOKEN_PATH, "utf8").trim();

const fetchInbox = async (inboxPath: string, init?: RequestInit) => {
  return await fetch(`${E2E_BASE_URL}${DEV_INBOX_PATH}${inboxPath}`, {
    ...init,
    headers: {
      "x-void-dev-trigger": readDevTriggerToken(),
    },
  });
};

const decodeHtml = (value: string) =>
  value
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&");

/**
 * Void's dev inbox has no JSON API: the list is an HTML table whose rows hold the subject link and
 * the recipients.
 */
const listDevInboxMessages = async (): Promise<Array<DevInboxMessage>> => {
  const response = await fetchInbox("");

  if (!response.ok) {
    throw new Error(`Dev inbox returned ${response.status}. Is the dev server running?`);
  }

  const html = await response.text();
  const rows = html.matchAll(
    /<tr>\s*<td><a href="[^"]*\/__void\/inbox\/([^/?"]+)\?[^"]*">(.*?)<\/a><\/td>\s*<td>.*?<\/td>\s*<td>(.*?)<\/td>/gs,
  );

  return Array.from(rows, (row) => ({
    id: row[1],
    subject: decodeHtml(row[2]),
    to: decodeHtml(row[3]),
  }));
};

/** The full `.eml`: headers, the text and html parts, and any attachments. */
export const getDevInboxRawMessage = async (id: string) => {
  const response = await fetchInbox(`/${id}/raw`);

  if (!response.ok) {
    throw new Error(`Failed to read dev inbox message ${id}: ${response.status}`);
  }

  return await response.text();
};

type WaitForDevInboxMessageOptions = {
  to: string;
  subject?: string;
  timeoutMs?: number;
};

/** Match on the recipient so parallel workers sharing one inbox don't read each other's mail. */
export const waitForDevInboxMessage = async ({
  to,
  subject,
  timeoutMs = 15_000,
}: WaitForDevInboxMessageOptions) => {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const messages = await listDevInboxMessages();
    const match = messages.find(
      (message) => message.to.includes(to) && (!subject || message.subject.includes(subject)),
    );

    if (match) {
      return match;
    }

    await new Promise((resolve) => {
      setTimeout(resolve, 250);
    });
  }

  throw new Error(`No email to ${to} arrived in the dev inbox within ${timeoutMs}ms`);
};

const decodeQuotedPrintable = (value: string) =>
  value
    .replaceAll(/=\r?\n/g, "")
    // A whole run at a time, since a character outside ASCII takes several.
    .replaceAll(/(?:=[0-9A-F]{2})+/g, (run) =>
      Buffer.from(run.replaceAll("=", ""), "hex").toString("utf8"),
    );

const decodeBase64Parts = (raw: string) =>
  Array.from(
    raw.matchAll(
      /Content-Transfer-Encoding:\s*base64\r?\n(?:[^\r\n]+\r?\n)*\r?\n([A-Za-z0-9+/=\r\n]+)/gi,
    ),
    (part) => Buffer.from(part[1].replaceAll(/\s/g, ""), "base64").toString("utf8"),
  );

/** Waits for the email and returns its bodies as text and HTML. */
const getDevInboxBodies = async (waitOptions: WaitForDevInboxMessageOptions) => {
  const message = await waitForDevInboxMessage(waitOptions);
  const raw = await getDevInboxRawMessage(message.id);

  return [decodeQuotedPrintable(raw), ...decodeBase64Parts(raw)];
};

/** Waits for the email and returns its HTML, to show it as a mail app would. */
export const getDevInboxHtml = async (waitOptions: WaitForDevInboxMessageOptions) => {
  for (const body of await getDevInboxBodies(waitOptions)) {
    const html = /<!DOCTYPE html[\s\S]*<\/html>/i.exec(body)?.[0];

    if (html) {
      return html;
    }
  }

  throw new Error(`The email to ${waitOptions.to} has no HTML`);
};

/** Waits for the email and returns the six- or eight-digit code in it. */
export const getDevInboxCode = async (waitOptions: WaitForDevInboxMessageOptions) => {
  for (const body of await getDevInboxBodies(waitOptions)) {
    const code = />\s*(\d{6}|\d{8})\s*</.exec(body)?.[1];

    if (code) {
      return code;
    }
  }

  throw new Error(`The email to ${waitOptions.to} has no code`);
};

type GetDevInboxLinkOptions = WaitForDevInboxMessageOptions & {
  /** A path segment the link must contain, such as `/reset-password`. */
  pathIncludes: string;
};

/**
 * Waits for the email and returns the first link in it that contains `pathIncludes`. Tests follow the
 * emailed link the way a person would, instead of reading tokens out of the database.
 */
export const getDevInboxLink = async ({ pathIncludes, ...waitOptions }: GetDevInboxLinkOptions) => {
  for (const body of await getDevInboxBodies(waitOptions)) {
    for (const [link] of body.matchAll(/https?:\/\/[^\s"'<>]+/g)) {
      const decodedLink = decodeHtml(link);

      if (decodedLink.includes(pathIncludes)) {
        return decodedLink;
      }
    }
  }

  throw new Error(`The email to ${waitOptions.to} has no link containing ${pathIncludes}`);
};
