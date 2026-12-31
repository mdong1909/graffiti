import {
  CHANGE_ISSUES,
  hasSomePermission,
  RESPOND_TO_FEED,
  SEARCH_RECORDS,
  SEE_FEED,
  SEE_FILES,
  SEE_ISSUES,
} from "@graffiti/shared/constants/permissions.ts";
import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import { requireViewer } from "./context";
import type { FateContext } from "./context";

/**
 * A permission from `ROLE_PERMISSIONS`, a list to hold any one of, or `own` when any signed-in person may ask and
 * the type or mutation itself answers only for them: their account, their invites, the documents they were asked to sign.
 */
export type PolicyRule = Permission | ReadonlyArray<Permission> | "own";

/**
 * Who may read each fate type. `define.ts` checks the rule before a type loads anything. The type's own code still
 * decides which records, so a team's id in a request reaches only a team the viewer belongs to.
 */
export const TYPE_POLICY: Readonly<Record<string, PolicyRule>> = {
  Envelope: "esignature.view",
  Recipient: "esignature.view",
  EnvelopeItem: "esignature.view",
  Field: "esignature.view",
  FieldSignature: "esignature.view",
  DocumentAuditLog: "esignature.view",
  DocumentAuditLogsPage: "esignature.view",
  RecipientSuggestions: "esignature.send",

  File: SEE_FILES,
  FilesPage: SEE_FILES,
  TagOverview: "files.manage",
  Category: "files.view",
  RecordTags: "estate.view",
  EstateSearch: SEARCH_RECORDS,
  FileSearch: SEE_FILES,
  FileCopy: SEE_FILES,

  Tender: "tenders.view",
  TendersPage: "tenders.view",

  Issue: SEE_ISSUES,
  IssuesPage: SEE_ISSUES,
  Project: "issues.view",
  IssueDrafts: "issues.update",

  EstateMap: "map.view",

  Equipment: "equipment.view",
  EquipmentPage: "equipment.view",

  Vendor: "vendors.view",
  VendorsPage: "vendors.view",
  Conversation: "vendors.view",
  ConversationGrant: "vendors.view",
  Comment: "vendors.view",
  CommentAuthor: "vendors.view",

  FeedPost: SEE_FEED,
  Feed: SEE_FEED,

  Team: "estate.view",
  TeamMember: "estate.view",
  TeamMembersPage: "estate.view",
  TeamMemberInvite: "people.manage",
  TeamMemberInvitesPage: "people.manage",
  TeamAnalytics: "estate.analytics",
  InvitingTeam: "own",
  TeamInvitation: "own",
  TeamInvitations: "own",

  // The same for everyone signed in: which build is live.
  AppVersion: "own",

  // What each row needs is asked when they are read.
  Notifications: "own",

  Viewer: "own",
  PasskeyProof: "own",
  SecurityAuditLog: "own",
  SecurityAuditLogsPage: "own",

  // Each one's own apps.
  AiAccess: "ai.connect",
  AiConnection: "ai.connect",
  EstateAiAccess: "estate.manage",
  AiRead: "estate.manage",
  AiReadsPage: "estate.manage",

  AdminUser: "site.manage",
  AdminUserRow: "site.manage",
  AdminUsersPage: "site.manage",
};

/**
 * Who may run each mutation. `server.ts` checks the rule before the mutation runs, and the function it calls checks
 * the same permission again for the team the record is in.
 */
export const MUTATION_POLICY: Readonly<Record<string, PolicyRule>> = {
  "envelope.update": "esignature.send",
  "envelope.renameItem": "esignature.send",
  "envelope.setRecipients": "esignature.send",
  "envelope.setFields": "esignature.send",
  "envelope.distribute": "esignature.send",
  "envelope.redistribute": "esignature.send",
  "envelope.duplicate": "esignature.send",
  "envelope.requestSignatures": "esignature.send",
  "envelope.cancel": "esignature.send",
  // The one change to who signs a document that is already out, and only for a signer whose account is off.
  "envelope.replaceSigner": "esignature.send",
  "envelope.bulkCancel": "esignature.send",
  // Someone who was asked to sign may hide their own copy, whatever their role. `deleteDocument` asks for
  // `esignature.send` to do more than that.
  "envelope.delete": "own",

  "file.recheck": "files.manage",
  "file.update": "files.tag",
  "file.setCategories": "files.manage",
  "category.restoreAliases": "files.manage",
  "category.reviewRule": "estate.manage",
  "category.merge": "estate.manage",
  "category.create": "files.manage",
  "category.update": "files.manage",
  // `files.manage` as well for a file someone else uploaded.
  "file.trash": "files.upload",
  "file.restore": "files.upload",

  "recordTags.change": "estate.view",
  // Kept without who searched. Nothing in the app reads it back. Not for contractors: it answers whether the estate has
  // the record that was picked.
  "search.log": "files.view",

  "tender.create": "tenders.manage",
  "tender.inviteVendors": "tenders.manage",
  "tender.resendInvite": "tenders.manage",

  "issue.create": CHANGE_ISSUES,
  "issue.draft": "issues.update",
  // `issues.update` as well for anything but its status.
  "issue.update": CHANGE_ISSUES,
  "issue.follow": SEE_ISSUES,
  "issue.read": SEE_ISSUES,
  "issue.readAll": SEE_ISSUES,
  "issue.comment": CHANGE_ISSUES,
  // Only one's own.
  "issue.editComment": CHANGE_ISSUES,
  // `deleteComment` asks for `issues.erase` as well for a comment someone else wrote.
  "issue.deleteComment": CHANGE_ISSUES,
  "issue.eraseComment": "issues.erase",
  "issue.addFile": CHANGE_ISSUES,
  "issue.removeFile": "issues.update",
  "issue.addTender": "issues.update",
  "issue.removeTender": "issues.update",
  "issue.addVendor": "issues.update",
  "issue.removeVendor": "issues.update",
  "issue.share": "issues.update",
  "issue.stopSharing": "issues.update",
  "issue.setProject": "issues.update",
  "project.create": "issues.update",
  "project.update": "issues.update",

  "feedPost.react": RESPOND_TO_FEED,
  // One of `CHANGE_ISSUES` as well on an issue's post, and `feed.respond` itself on any other.
  "feedPost.comment": RESPOND_TO_FEED,
  // `feed.moderate` as well for a comment someone else wrote, or `issues.erase` on an issue's post.
  "feedPost.deleteComment": RESPOND_TO_FEED,
  "feedPost.reactToComment": RESPOND_TO_FEED,
  "feed.read": SEE_FEED,

  "estateMap.import": "map.manage",
  "estateMap.addPin": "map.annotate",
  "estateMap.updatePin": "map.annotate",
  "estateMap.removePin": "map.annotate",

  "equipment.create": "equipment.update",
  "equipment.update": "equipment.update",
  "equipment.addItems": "equipment.update",
  "equipment.updateItem": "equipment.update",
  "equipment.replaceUnit": "equipment.update",
  "equipment.setRetired": "equipment.update",
  "equipment.linkFile": "equipment.update",
  "equipment.unlinkFile": "equipment.update",

  "vendor.create": "vendors.update",
  "vendor.update": "vendors.update",
  "vendor.setArchived": "vendors.update",
  "vendor.delete": "vendors.update",
  "vendor.merge": "vendors.merge",
  "vendor.invite": "people.manage",
  "vendor.endAccess": "people.manage",
  "vendor.shareAgain": "issues.update",

  // The estate comments only on vendors so far.
  "conversation.comment": "vendors.update",
  "conversation.edit": "vendors.update",
  "conversation.delete": "vendors.update",
  "conversation.react": "vendors.update",

  "team.update": "estate.manage",
  "team.updateSettings": "estate.manage",
  "team.inviteMembers": "people.manage",
  "team.resendInvite": "people.manage",
  "team.deleteInvites": "people.manage",
  "team.updateMember": "people.manage",
  "team.deleteMembers": "people.manage",

  "estateAiAccess.set": "estate.manage",
  // `disconnectAiApp` asks for `estate.manage` as well for someone else's.
  "aiConnection.end": "ai.connect",

  "notifications.read": "own",

  "viewer.confirmEmailChange": "own",
  "viewer.updateProfile": "own",
  "passkeyProof.createChallenge": "own",
  "passkeyProof.sendCode": "own",
  "passkeyProof.confirm": "own",

  // Anyone signed in may send it. Nothing in the app reads it back.
  "feedback.send": "own",

  "adminUser.requestEmailChange": "people.manage",
  "adminUser.update": "people.manage",
  "adminUser.enable": "people.manage",
  "adminUser.disable": "people.manage",
  "adminUser.resetTwoFactor": "people.manage",
};

/**
 * Refuses the viewer unless their role in the team they work in now satisfies `rule`. A missing rule refuses everyone.
 */
export const enforcePolicy = async (ctx: FateContext | undefined, rule: PolicyRule | undefined) => {
  requireViewer(ctx);

  if (rule === "own") {
    return;
  }

  const membership = await ctx?.getMembership();

  if (!rule || !membership || !hasSomePermission(membership, rule)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not authorized to perform this action.",
    });
  }
};
