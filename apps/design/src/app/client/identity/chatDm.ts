// @ts-nocheck -- it reads records, and there is no server to type them yet

import { fbs } from "fbtee";

import type { WorkspaceResult } from "../../records.ts";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { googleChatDmUrl } from "../../shared/google-chat.ts";

/**
 * Where Message opens for someone: the direct message you already have with them in Google
 * Chat, or null when there's none to open, so the button shows as unavailable rather than dead.
 * Google has no link that opens a direct message from an email address.
 */
export function chatDmLink(result: WorkspaceResult<string | null> | null | undefined) {
  return result?.status === "ok" && result.data ? googleChatDmUrl(result.data) : null;
}

/** Why Message can't open a direct message, on its button. */
export function messageUnavailable(): string {
  return fbs(
    "Message isn’t available yet, because Graffiti can’t open Google Chat conversations.",
    "Tooltip of the Message button on someone's profile and card while it can't be used",
  );
}
