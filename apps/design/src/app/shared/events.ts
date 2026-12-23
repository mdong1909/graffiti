import { lineText } from "@graffiti/shared/lines/lineSentence.ts";

import type { JsonValue } from "./json.ts";

/** Who did something, as the event log names them. */
export interface GraffitiEventActor {
  name: string;
  email: string | null;
  username: string | null;
}

/**
 * One event from Graffiti's event log (`docs/event-log.md`): its sentence, who and when, and for
 * admins what's stored. Plain data for browser and worker. Fate returns it as a `GraffitiEvent`
 * record whose `actor` is their `Person` (`src/server/fate/graffiti-events.ts`).
 */
export interface GraffitiEvent {
  id: string;
  /** `emoji.uploaded`. */
  kind: string;
  /** The tool it's from, the part of the kind before the dot (`emoji`), for its icon. */
  tool: string;
  /** Ms since the epoch. */
  at: number;
  /** Null for Graffiti itself, and when the viewer is told what happened without who did it. */
  actor: GraffitiEventActor | null;
  /** Who did it by name, as the line writes them; null when `actor` is. */
  actorName: string | null;
  /**
   * What happened, with `{actor}` and `{target}` where who and what go
   * (`@graffiti/shared/lines/lineSentence.ts`); with no `{actor}`, a sentence of its own.
   */
  sentence: string;
  /** The sentence without who did it, for a list of their own lines ("Added {target}"). */
  own: string | null;
  target: string;
  href: string | null;
  visibility: "public" | "private" | "involved" | "admins";
  /** `emoji/<id>`. */
  object: string;
  /** Whose thing it was, when not the actor's. Admins only. */
  subjectEmail: string | null;
  /** `web`, `cli`, `job:<name>`. Admins only. */
  via: string | null;
  /** False for a kind no code knows any more, shown by its name alone. */
  known: boolean;
  redacted: boolean;
  version: number;
  /** The stored data, for admins; null for everyone else. */
  stored: JsonValue | null;
  requestId: string | null;
}

/** The tool a kind belongs to: `emoji` for `emoji.uploaded`. */
export function eventTool(kind: string): string {
  return kind.split(".")[0] ?? kind;
}

/** The event as one line of text: "Namey added :party:", or the sentence it already is. */
export function eventText(event: Pick<GraffitiEvent, "actorName" | "sentence" | "target">): string {
  return lineText(event.sentence, { actor: event.actorName ?? "", target: event.target });
}
