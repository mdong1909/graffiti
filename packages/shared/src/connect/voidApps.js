// @ts-check
// Plain JS with JSDoc types: `void-apps` in @graffiti/tooling reads it in Node, and Node won't strip
// types under node_modules. Import nothing.

/**
 * A Void app: its project, where it's built, and how Graffiti shows it.
 * @typedef {object} VoidAppEntry
 * @property {string} id its id, in the records that name it: `bastion`
 * @property {string} project its Void project, which Graffiti will check a calling app against once
 *   Void says which project a call comes from
 * @property {string | undefined} [projectId] its Void project's id, which names its database: a
 *   deploy takes a restore point there first, and refuses the project without one
 * @property {string | undefined} [demoProject] the Void project its demo deploys to, if it has one
 * @property {string | undefined} [folder] its folder in this repository; an app from another
 *   repository has none, and the deploy command and the root's checks skip it
 * @property {string} name its product name, never translated
 * @property {string} description what it is, a sentence for its tool in Graffiti
 * @property {string} origin where its pages are, only for building links to them; never a reason
 *   to trust a request
 * @property {import("../theme/color.ts").ToolColor} color its color, for its tool and its marks
 * @property {VoidAppDesktop | undefined} [desktop] its desktop builds, if it has any, which the
 *   deploy command uploads to its R2 bucket
 */

/**
 * Where an app's desktop builds go (docs/apps.md, section 3). The release task packs and signs
 * them into `dist/<prefix>/` in the bucket's layout, with release notes in `<prefix>-releases.toml`
 * at the repository's root, and `void-apps deploy` uploads them under `<prefix>/` in `bucket`.
 * @typedef {object} VoidAppDesktop
 * @property {string} prefix the folder in `dist/` and in the bucket: `host`
 * @property {string | undefined} [bucket] the app's own R2 bucket, the one `void/storage` binds;
 *   until it's named, the deploy command lists the builds and refuses to upload them
 */

/**
 * Type-checks an entry in `VOID_APPS`, and keeps its origin an origin.
 * @param {VoidAppEntry} entry
 * @returns {VoidAppEntry}
 */
export function voidAppEntry(entry) {
  if (new URL(entry.origin).origin !== entry.origin) {
    throw new Error(`A Void app's origin is only its origin: ${entry.origin}`);
  }
  return entry;
}

/** Graffiti's entry, which its `defineApp` reads its id and name from. */
export const GRAFFITI_VOID_APP = voidAppEntry({
  id: "graffiti",
  project: "graffiti",
  folder: "apps/graffiti",
  name: "Graffiti",
  description: "The company’s home for people, teams, services, and tools.",
  origin: "https://graffiti.apps.example.com",
  color: "plum",
});

/** Bastion's entry, which its `defineApp` reads its id and name from. */
export const BASTION_VOID_APP = voidAppEntry({
  id: "bastion",
  project: "bastion",
  demoProject: "bastion-demo",
  folder: "apps/bastion",
  name: "Bastion",
  description: "Claude and Codex on your own computer, from anywhere.",
  origin: "https://bastion.apps.example.com",
  color: "grape",
  // No bucket yet: which R2 bucket a Void project's `void/storage` binds, and whether `cf` can
  // write to it, isn't known (docs/apps.md, Not verified).
  desktop: { prefix: "host" },
});

/**
 * Every Void app, the one list the deploy command, Graffiti's tools, its bell, feedback and `/admin`
 * read. It's reviewed in code rather than an admin setting, since an entry decides which project
 * may reach everyone's bell and send feedback for them (Graffiti's SECURITY.md, Outside apps).
 * @type {ReadonlyArray<VoidAppEntry>}
 */
export const VOID_APPS = [
  GRAFFITI_VOID_APP,
  BASTION_VOID_APP,
  // void-apps new: new entries go above this line.
];

/**
 * The Void app with id `id`, if any: ids arrive in records and routes as plain strings.
 * @param {string} id
 * @returns {VoidAppEntry | null}
 */
export function voidApp(id) {
  return VOID_APPS.find((entry) => entry.id === id) ?? null;
}

/**
 * The Void apps other than `self`'s own: the ones an app shows, sends to, and hears from.
 * @param {string} self
 * @returns {Array<VoidAppEntry>}
 */
export function otherVoidApps(self) {
  return VOID_APPS.filter((entry) => entry.id !== self);
}
