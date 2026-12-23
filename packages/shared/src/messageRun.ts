import { dayNumber } from "./time/time.ts";

/** Messages by one person closer together than this read as one block, as in Slack. */
const RUN_GAP = 5 * 60_000;

/** Who wrote a message and when, as `continuesMessage` compares them. */
export interface MessageAuthorship {
  /** Anything that names one person: an email, an account ID. Null when the source doesn't say. */
  author: string | null;
  /** In ms since the epoch, or null when the source doesn't say. */
  at: number | null;
}

/**
 * Whether `message` carries on from `previous`, the one drawn right above it, so its author's face
 * and name aren't repeated: the same author, on the same day in the reader's `timeZone`, within 5
 * minutes. Either may be the newer, since some lists start with the newest. Null
 * is anything that isn't a message, such as a status change between two.
 */
export function continuesMessage(
  message: MessageAuthorship | null,
  previous: MessageAuthorship | null,
  timeZone: string,
): boolean {
  return (
    message !== null &&
    previous !== null &&
    message.author !== null &&
    message.author === previous.author &&
    message.at !== null &&
    previous.at !== null &&
    Math.abs(message.at - previous.at) <= RUN_GAP &&
    dayNumber(message.at, timeZone) === dayNumber(previous.at, timeZone)
  );
}
