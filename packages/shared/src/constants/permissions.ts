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
  /** Fix a file's name, description or vendor. */
  | "files.tag"
  /** Change the tags, on a file or in the list. */
  | "files.manage"
  /** See the files one's vendor uploaded, and the ones on issues shared with it. */
  | "files.viewShared"
  /** Upload files for one's vendor. */
  | "files.uploadShared"
  /** See every tender, and open its bids once it has closed. */
  | "tenders.view"
  /** Open a tender and invite vendors to it. */
  | "tenders.manage"
  /** See every vendor, with its history across the other tools. */
  | "vendors.view"
  /** Add, change, archive and comment on vendors, and delete one that nothing links to. */
  | "vendors.update"
  /** Delete anyone's comment on a vendor. */
  | "vendors.moderate"
  /** Merge two vendors into one, for good. */
  | "vendors.merge"
  /** See every issue. */
  | "issues.view"
  /** Open, change, close, reopen and comment on an issue. */
  | "issues.update"
  /** Delete anyone's comment on an issue, read what a deleted or edited one said, and erase its words for good. */
  | "issues.erase"
  /** See the issues shared with one's vendor. */
  | "issues.viewShared"
  /** Open an issue, which is then shared with one's vendor, and comment on one, attach files and change its status. */
  | "issues.updateShared"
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
  /** Read what happened to the issues and files one can see. */
  | "feed.viewShared"
  /** React to what happened to an issue one can see. */
  | "feed.respondShared"
  /** Connect an AI app, which then reads what the person sees. */
  | "ai.connect"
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
  "ai.connect",
  "estate.view",
];

// None of the permissions above: each of those means everything the estate has, and hiding part of it afterwards
// would show the rest wherever a check was forgotten.
const CONTRACTOR_PERMISSIONS: Array<Permission> = [
  "files.viewShared",
  "files.uploadShared",
  "issues.viewShared",
  "issues.updateShared",
  "feed.viewShared",
  "feed.respondShared",
];

const ROLE_PERMISSIONS = {
  [EstateMemberRole.AGENT]: MEMBER_PERMISSIONS,
  [EstateMemberRole.COUNCIL]: MEMBER_PERMISSIONS,
  [EstateMemberRole.CONTRACTOR]: CONTRACTOR_PERMISSIONS,
} satisfies Record<EstateMemberRole, Array<Permission>>;

/** The roles of the estate's own people, which an admin can give anyone. A contractor also needs a vendor. */
export const STAFF_ROLES = [EstateMemberRole.AGENT, EstateMemberRole.COUNCIL] as const;

/** An admin holds every permission, whatever their role. */
export const hasPermission = ({ role, isAdmin }: MemberAccess, permission: Permission) =>
  isAdmin || roleHasPermission(role, permission);

/** Whether they hold the permission, or any one of several. */
export const hasSomePermission = (
  access: MemberAccess,
  permission: Permission | ReadonlyArray<Permission>,
) =>
  (typeof permission === "string" ? [permission] : permission).some((each) =>
    hasPermission(access, each),
  );

/**
 * For what contractors do too, with the issues and files they may see. The code behind each asks `isVisibleIssue` or
 * `isVisibleFile` which those are, and `visiblePosts` does for the feed.
 */
export const SEE_ISSUES = ["issues.view", "issues.viewShared"] as const satisfies Array<Permission>;
export const CHANGE_ISSUES = [
  "issues.update",
  "issues.updateShared",
] as const satisfies Array<Permission>;
export const SEE_FILES = ["files.view", "files.viewShared"] as const satisfies Array<Permission>;
export const UPLOAD_FILES = [
  "files.upload",
  "files.uploadShared",
] as const satisfies Array<Permission>;

export const SEE_FEED = ["feed.view", "feed.viewShared"] as const satisfies Array<Permission>;
export const RESPOND_TO_FEED = [
  "feed.respond",
  "feed.respondShared",
] as const satisfies Array<Permission>;

/** Whoever sees any issue or file can search for the ones they see. */
export const SEARCH_RECORDS = [...SEE_ISSUES, ...SEE_FILES] as const satisfies Array<Permission>;

/** The roles that hold a permission without being an admin. None, for what only admins may do. */
export const getRolesWithPermission = (permission: Permission) =>
  Object.values(EstateMemberRole).filter((role) => roleHasPermission(role, permission));

const roleHasPermission = (role: EstateMemberRole, permission: Permission) => {
  // One added by a newer version than this one holds nothing here.
  const permissions: Partial<Record<EstateMemberRole, Array<Permission>>> = ROLE_PERMISSIONS;

  return permissions[role]?.includes(permission) ?? false;
};
