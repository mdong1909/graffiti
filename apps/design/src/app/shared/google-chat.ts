import { ORIGINS } from "./origins.ts";

/**
 * Opens the direct message `space` (its Chat API resource name, `spaces/AAAA…`) in Google Chat.
 * Google has no link that opens a direct message from an email address alone, so the space
 * comes from the Chat API (`findChatDm`).
 */
export function googleChatDmUrl(space: string): string {
  return `${ORIGINS.googleChat}/dm/${encodeURIComponent(space.replace(/^spaces\//, ""))}`;
}
