import { EstateMemberRole } from "../records/enums.ts";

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
  /** Fix a file's name, description, vendor or the day it was added. */
  | "files.tag"
  /** Change the tags, on a file or in the list. */
  | "files.manage"
  /** See every tender, and open its bids once it has closed. */
  | "tenders.view"
  /** Open a tender and invite vendors to it. */
  | "tenders.manage"
  /** See every vendor, with its history across the other tools. */
  | "vendors.view"
  /** Add, change and archive vendors, and delete one that nothing links to. */
  | "vendors.update"
  /** Merge two vendors into one, for good. */
  | "vendors.merge"
  /** See every issue. */
  | "issues.view"
  /** Open, change, close, reopen and comment on an issue. */
  | "issues.update"
  /** Delete anyone's comment on an issue, read what a deleted or edited one said, and erase its words for good. */
  | "issues.erase"
  /** See the estate's map, with the notes and cameras on it. */
  | "map.view"
  /** Add, change and remove notes and cameras on the map. */
  | "map.annotate"
  /** Import the estate's map, or replace it. */
  | "map.manage"
  /** See the equipment, with its files. */
  | "equipment.view"
  /** Add, change, replace and retire equipment, and link files to it. */
  | "equipment.update"
  /** Read what happened across the estate. Each tool's events also need the permission that shows the tool. */
  | "feed.view"
  /** React to what happened, and comment on it. A comment on an issue also needs `issues.update`. */
  | "feed.respond"
  /** Delete anyone's comment on what happened. An issue's comments go by `issues.erase` instead. */
  | "feed.moderate"
  /** See the estate and who belongs to it. */
  | "estate.view"
  /** Change the estate's name, picture, email and settings. */
  | "estate.manage"
  /** Read how much each person sends. */
  | "estate.analytics"
  /** Invite people, change roles and end memberships. */
  | "people.manage"
  /** See everyone's accounts in the team's settings. */
  | "site.manage";

/** What a member is in the estate. An admin may do everything, whatever their role. */
export type MemberAccess = {
  role: EstateMemberRole;
  isAdmin: boolean;
};

const MEMBER_PERMISSIONS: Array<Permission> = [
  "esignature.view",
  "esignature.send",
  "files.view",
  "files.upload",
  "files.tag",
  "files.manage",
  "tenders.view",
  "tenders.manage",
  "vendors.view",
  "vendors.update",
  "issues.view",
  "issues.update",
  "map.view",
  "map.annotate",
  "equipment.view",
  "equipment.update",
  "feed.view",
  "feed.respond",
  "estate.view",
];

const ROLE_PERMISSIONS = {
  [EstateMemberRole.AGENT]: MEMBER_PERMISSIONS,
  [EstateMemberRole.COUNCIL]: MEMBER_PERMISSIONS,
} satisfies Record<EstateMemberRole, Array<Permission>>;

/** An admin holds every permission, whatever their role. */
export const hasPermission = ({ role, isAdmin }: MemberAccess, permission: Permission) =>
  isAdmin || roleHasPermission(role, permission);

/** The roles that hold a permission without being an admin. None, for what only admins may do. */
export const getRolesWithPermission = (permission: Permission) =>
  Object.values(EstateMemberRole).filter((role) => roleHasPermission(role, permission));

const roleHasPermission = (role: EstateMemberRole, permission: Permission) => {
  // One added by a newer version than this one holds nothing here.
  const permissions: Partial<Record<EstateMemberRole, Array<Permission>>> = ROLE_PERMISSIONS;

  return permissions[role]?.includes(permission) ?? false;
};
