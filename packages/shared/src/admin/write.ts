/**
 * Every settings write as one input, for an app's one mutation (`settings.write` on the server
 * checks who may make it). Plain zod, so the browser and worker share it.
 */

import { z } from "zod";

const key = z.string().max(100);
// The level: a scope the setting names and an ID, or "*" for its each row. Both null is Everyone.
const scope = z.string().max(40).nullable().optional();
const id = z.string().max(200).nullable().optional();
const note = z.string().max(500).nullable();
// How long a change lasts, in ms, or null for no end; the server sets when it ends.
const lastsMs = z.number().int().nullable();
// The `updatedAt` of the level the writer saw, or null if they saw no override there.
const expected = z.number().int().nullable();
const proposal = z.string().max(40);

export const settingsWriteInput = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("change"),
    key,
    scope,
    id,
    value: z.json(),
    lastsMs,
    note,
    expected,
  }),
  z.object({ action: z.literal("reset"), key, scope, id, note, expected }),
  z.object({
    action: z.literal("propose"),
    key,
    scope,
    id,
    value: z.json().nullable(),
    reset: z.boolean(),
    lastsMs,
    reason: z.string().max(500),
  }),
  z.object({ action: z.literal("approve"), id: proposal, note }),
  z.object({ action: z.literal("reject"), id: proposal, note }),
]);

export type SettingsWriteInput = z.infer<typeof settingsWriteInput>;

/**
 * A change or reset at a level the app names itself (a project's own, from its page), for a
 * scope's editors, who neither propose nor decide proposals.
 */
export const levelWriteInput = z.discriminatedUnion("action", [
  z.object({ action: z.literal("change"), key, value: z.json(), lastsMs, note, expected }),
  z.object({ action: z.literal("reset"), key, note, expected }),
]);

export type LevelWriteInput = z.infer<typeof levelWriteInput>;
