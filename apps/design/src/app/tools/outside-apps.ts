import { otherVoidApps, voidApp } from "@graffiti/shared/connect/voidApps.js";
import type { VoidAppEntry } from "@graffiti/shared/connect/voidApps.js";

/**
 * An internal app built on Void that Graffiti works with: a tool like any other, whose link opens
 * the app's own site, its notifications in the bell, and feedback sent from its pages onto
 * Graffiti's board. The apps call each other server to server,
 * never from the browser, through Void's identity between projects; until Void has it, each call
 * is a stub marked `VOID-WORKAROUND(app-to-app)`.
 */
export type OutsideApp = VoidAppEntry;

/** Where an outside app's pages are, as its tool links to them: an `https` origin. */
export type OutsideAppOrigin = `https://${string}`;

/** Whether `origin` is one an outside app's tool can link to. */
export function isOutsideAppOrigin(origin: string): origin is OutsideAppOrigin {
  return origin.startsWith("https://");
}

/**
 * The outside apps: every Void app but Graffiti, from the one list of Void apps
 * (`@graffiti/shared/connect/voidApps.js`), reviewed in code rather than an admin setting, since an
 * entry decides which project may reach everyone's bell and send feedback for them (`FIXED` in
 * `src/tools/admin/fixed.server.ts` shows it on `/admin`). SECURITY.md's Outside apps section says
 * what each entry is trusted with.
 */
export const OUTSIDE_APPS: ReadonlyArray<OutsideApp> = otherVoidApps("graffiti");

/** The outside app with id `id`, if any. */
export function outsideApp(id: string): OutsideApp | null {
  return id === "graffiti" ? null : voidApp(id);
}
