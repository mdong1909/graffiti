export type VoidAppEntry = {
  /**
   * its id, in the records that name it: `bastion`
   */
  id: string;
  /**
   * its Void project, which Graffiti will check a calling app against once
   * Void says which project a call comes from
   */
  project: string;
  /**
   * its Void project's id, which names its database: a
   * deploy takes a restore point there first, and refuses the project without one
   */
  projectId?: string | undefined;
  /**
   * the Void project its demo deploys to, if it has one
   */
  demoProject?: string | undefined;
  /**
   * its folder in this repository; an app from another
   * repository has none, and the deploy command and the root's checks skip it
   */
  folder?: string | undefined;
  /**
   * its product name, never translated
   */
  name: string;
  /**
   * what it is, a sentence for its tool in Graffiti
   */
  description: string;
  /**
   * where its pages are, only for building links to them; never a reason
   * to trust a request
   */
  origin: string;
  /**
   * its color, for its tool and its marks
   */
  color: import("@graffiti/shared/color").ToolColor;
  /**
   * its desktop builds, if it has any, which the
   * deploy command uploads to its R2 bucket
   */
  desktop?: VoidAppDesktop | undefined;
};
export type VoidAppDesktop = {
  /**
   * the folder in `dist/` and in the bucket: `host`
   */
  prefix: string;
  /**
   * the app's own R2 bucket, the one `void/storage` binds;
   * until it's named, the deploy command lists the builds and refuses to upload them
   */
  bucket?: string | undefined;
};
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
 * @property {import("@graffiti/shared/color").ToolColor} color its color, for its tool and its marks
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
export declare function voidAppEntry(entry: VoidAppEntry): VoidAppEntry;
/** Graffiti's entry, which its `defineApp` reads its id and name from. */
export declare const GRAFFITI_VOID_APP: VoidAppEntry;
/** Bastion's entry, which its `defineApp` reads its id and name from. */
export declare const BASTION_VOID_APP: VoidAppEntry;
/**
 * Every Void app, the one list the deploy command, Graffiti's tools, its bell, feedback and `/admin`
 * read. It's reviewed in code rather than an admin setting, since an entry decides which project
 * may reach everyone's bell and send feedback for them (Graffiti's SECURITY.md, Outside apps).
 * @type {ReadonlyArray<VoidAppEntry>}
 */
export declare const VOID_APPS: ReadonlyArray<VoidAppEntry>;
/**
 * The Void app with id `id`, if any: ids arrive in records and routes as plain strings.
 * @param {string} id
 * @returns {VoidAppEntry | null}
 */
export declare function voidApp(id: string): VoidAppEntry | null;
/**
 * The Void apps other than `self`'s own: the ones an app shows, sends to, and hears from.
 * @param {string} self
 * @returns {Array<VoidAppEntry>}
 */
export declare function otherVoidApps(self: string): Array<VoidAppEntry>;
