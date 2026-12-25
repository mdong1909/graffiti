import { TeamMemberRole } from "../records/enums.ts";

/**
 * What a member of the estate can be allowed to do. Code asks for one of these, never for a role.
 */
export type Permission =
  /** See every document, drafts included, with its files and history. */
  | "esignature.view"
  /** Create, edit, send, cancel and delete documents, and read the signing links of the people asked to sign. */
  | "esignature.send"
  /** See and open every file. */
  | "files.view"
  /** Upload files. */
  | "files.upload"
  /** Fix a file's name, description, vendor or area of work. */
  | "files.tag"
  /** Confirm a contract's dates, mark it ended, and change the categories, on a file or in the list. */
  | "files.manage"
  /** See every tender, and open its bids once it has closed. */
  | "tenders.view"
  /** Open a tender and invite vendors to it. */
  | "tenders.manage"
  /** Read what happened across the estate. Each tool's events also need the permission that shows the tool. */
  | "feed.view"
  /** See the estate and who belongs to it. */
  | "estate.view"
  /** Change the estate's name, picture, email and settings. */
  | "estate.manage"
  /** Read how much each person sends. */
  | "estate.analytics"
  /** Invite people, change roles and end memberships. */
  | "people.manage"
  /** Open the admin pages and use what is on them. */
  | "site.manage";

const ROLE_PERMISSIONS = {
  [TeamMemberRole.ADMIN]: [
    "esignature.view",
    "esignature.send",
    "files.view",
    "files.upload",
    "files.tag",
    "files.manage",
    "tenders.view",
    "tenders.manage",
    "feed.view",
    "estate.view",
    "estate.manage",
    "estate.analytics",
    "people.manage",
    "site.manage",
  ],
  [TeamMemberRole.AGENT]: [
    "esignature.view",
    "esignature.send",
    "files.view",
    "files.upload",
    "files.tag",
    "files.manage",
    "tenders.view",
    "tenders.manage",
    "feed.view",
    "estate.view",
  ],
  [TeamMemberRole.COUNCIL]: [
    "esignature.view",
    "files.view",
    "files.upload",
    "files.tag",
    "tenders.view",
    "feed.view",
    "estate.view",
  ],
} satisfies Record<TeamMemberRole, Array<Permission>>;

export const hasPermission = (role: TeamMemberRole, permission: Permission) => {
  const permissions: Array<Permission> = ROLE_PERMISSIONS[role];

  return permissions.includes(permission);
};

export const getRolesWithPermission = (permission: Permission) =>
  Object.values(TeamMemberRole).filter((role) => hasPermission(role, permission));
