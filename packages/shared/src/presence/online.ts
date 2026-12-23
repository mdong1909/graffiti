import { z } from "zod";

/**
 * Whether someone has the app open right now, shared by the online room (`defineOnlineRoom`) and
 * the dots on avatars (`useOnline`, `AvatarPresence`).
 *
 * - **online**: one of their tabs had a real interaction in the last {@link IDLE_AFTER_MS}.
 * - **idle**: a tab is open, but no one has touched it for that long, or it has been hidden for
 *   {@link HIDDEN_IDLE_AFTER_MS}. Never "away".
 * - **offline**: no tab open, or they turned off showing when they're online. No dot is drawn.
 */
export type OnlineStatus = "online" | "idle" | "offline";

export interface Online {
  status: OnlineStatus;
  /**
   * The day they were last active, as a moment in it that says nothing of when (epoch ms), so no
   * one can trace their hours. Only while they're offline: null while they're online or idle, and
   * when it's unknown or they don't share it.
   */
  lastActiveAt: number | null;
}

/** No interaction for this long makes a visible tab idle. */
export const IDLE_AFTER_MS = 10 * 60_000;

/** A hidden tab turns idle after this long, so a quick tab switch doesn't flicker the dot. */
export const HIDDEN_IDLE_AFTER_MS = 5 * 60_000;

/** An active tab tells the room it's still active this often, to keep `lastActiveAt` fresh. */
export const ACTIVE_HEARTBEAT_MS = 60_000;

/**
 * How long another app's word that someone is online or idle in it stands (`elsewhere` on the
 * online room), unless it says so again. An app that stops reaching the room, without saying
 * they left, can't keep them online longer than this.
 */
export const ELSEWHERE_TTL_MS = 15 * 60_000;

/** An app says again that someone is still online at least this often, well inside the TTL. */
export const ELSEWHERE_REPORT_EVERY_MS = 5 * 60_000;

/** The most people one tab can watch at once; an org chart is the biggest page. */
export const MAX_WATCHED = 500;

/** Who someone is to the online room: the app's own id for them, such as a username. */
export const onlineId = z.string().min(1).max(320);

export const onlineClientMessage = z.discriminatedUnion("type", [
  /** Sent when the tab turns active or inactive, and every minute while it stays active. */
  z.object({ type: z.literal("activity"), active: z.boolean() }),
  /** Everyone this tab shows an avatar for, replacing the last list. */
  z.object({ type: z.literal("watch"), ids: z.array(onlineId).max(MAX_WATCHED) }),
  /**
   * MIGRATION(online-share): a tab opened before 2026-12-19 changing "Show when I’m online", which
   * is a fate mutation now. The room refuses it. Delete this after 2027-01-16.
   */
  z.object({ type: z.literal("share"), share: z.boolean() }),
]);

const onlineStatus = z.enum(["online", "idle", "offline"]);

export const onlineServerMessage = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("online"),
    people: z.array(
      z.object({ id: z.string(), status: onlineStatus, lastActiveAt: z.number().nullable() }),
    ),
  }),
]);

export type OnlineClientMessage = z.output<typeof onlineClientMessage>;
export type OnlineServerMessage = z.input<typeof onlineServerMessage>;
