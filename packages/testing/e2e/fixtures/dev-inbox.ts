import { readFileSync } from "node:fs";
import path from "node:path";

import { expect } from "@playwright/test";

import { E2E_BASE_URL } from "./dev-server";

export type DevInboxMessage = {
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
export const listDevInboxMessages = async (): Promise<Array<DevInboxMessage>> => {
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
const getDevInboxRawMessage = async (id: string) => {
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
    .replaceAll(/=([0-9A-F]{2})/g, (_match, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    );

const decodeBase64Parts = (raw: string) =>
  Array.from(
    raw.matchAll(
      /Content-Transfer-Encoding:\s*base64\r?\n(?:[^\r\n]+\r?\n)*\r?\n([A-Za-z0-9+/=\r\n]+)/gi,
    ),
    (part) => Buffer.from(part[1].replaceAll(/\s/g, ""), "base64").toString("utf8"),
  );

type GetDevInboxLinkOptions = WaitForDevInboxMessageOptions & {
  /** A path segment the link must contain, such as `/reset-password`. */
  pathIncludes: string;
};

/**
 * Waits for the email and returns the first link in it that contains `pathIncludes`. Tests follow the
 * emailed link the way a person would, instead of reading tokens out of the database.
 */
export const getDevInboxLink = async ({ pathIncludes, ...waitOptions }: GetDevInboxLinkOptions) => {
  const message = await waitForDevInboxMessage(waitOptions);

  const raw = await getDevInboxRawMessage(message.id);

  const bodies = [decodeQuotedPrintable(raw), ...decodeBase64Parts(raw)];

  for (const body of bodies) {
    for (const [link] of body.matchAll(/https?:\/\/[^\s"'<>]+/g)) {
      const decodedLink = decodeHtml(link);

      if (decodedLink.includes(pathIncludes)) {
        return decodedLink;
      }
    }
  }

  throw new Error(`The email to ${waitOptions.to} has no link containing ${pathIncludes}`);
};

/**
 * Checks how many emails the dev inbox holds for an address. A count above zero is
 * polled for, because the email is sent by a Workflow after the request that triggered it returns;
 * zero is checked once and can only catch an email that is already there.
 */
export const expectDevInboxMessageCount = async (email: string, expected: number) => {
  const countMessages = async () => {
    const messages = await listDevInboxMessages();

    return messages.filter((message) => message.to.includes(email)).length;
  };

  if (expected === 0) {
    expect(await countMessages()).toBe(0);

    return;
  }

  await expect.poll(countMessages, { timeout: 15_000 }).toBe(expected);
};
