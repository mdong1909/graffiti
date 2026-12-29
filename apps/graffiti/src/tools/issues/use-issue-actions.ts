import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { ZIssueDraftsSchema } from "./schema";
import type {
  CommentIssueInput,
  CreateIssueInput,
  CreateProjectInput,
  EditCommentInput,
  IssueDraft,
  UpdateIssueInput,
  UpdateProjectInput,
} from "./schema";
import { IssueRowView, IssuesPageView, IssueView } from "./views";
import type { IssueMemberRow } from "./views";

/**
 * What people do to issues. Each resolves to whether it worked, and `error` says why the last one didn't.
 */
export const useIssueActions = (onRefresh: () => Promise<void>) => {
  const fate = useFateClient();
  const [error, setError] = useState<string | null>(null);

  const settle = async (write: () => Promise<void>) => {
    setError(null);

    try {
      await write();

      return true;
    } catch (error_) {
      setError(AppError.parseError(error_).userMessage ?? "Couldn’t save it. Try again.");

      return false;
    }
  };

  const update = async (input: UpdateIssueInput, shown: object = {}) =>
    await settle(async () => {
      await unwrapMutation(
        fate.mutations.issue.update({
          input,
          optimistic: shown,
          view: IssueView,
        }),
      );
    });

  return {
    error,
    clearError: () => setError(null),
    /** What the AI drafts from an email or chat, or null when it didn't work. Nothing is saved. */
    draft: async (text: string) => {
      let drafts: Array<IssueDraft> | null = null;

      await settle(async () => {
        const result: { drafts: string } = await unwrapMutation(
          fate.mutations.issue.draft({
            input: {
              text,
            },
            view: DRAFTS_SELECTION,
          }),
        );

        drafts = ZIssueDraftsSchema.parse(JSON.parse(result.drafts));
      });

      return drafts;
    },
    create: async (input: CreateIssueInput) =>
      await settle(async () => {
        await unwrapMutation(
          fate.mutations.issue.create({
            input,
            view: IssueView,
          }),
        );
        await onRefresh();
      }),
    update,
    setStatus: async (id: string, status: IssueStatus) => await update({ id, status }, { status }),
    setOwner: async (id: string, { userId, name }: IssueMemberRow) =>
      await update({ id, ownerId: userId }, { ownerId: userId, ownerName: name }),
    follow: async (id: string, isFollowing: boolean) =>
      await settle(async () => {
        await unwrapMutation(
          fate.mutations.issue.follow({
            input: {
              id,
              isFollowing,
            },
            view: IssueView,
          }),
        );
      }),
    // Not worth an error: it stays unread, and opening it again tries again.
    // Opening an issue asks for its activity by itself. One already open needs what made it unread.
    read: async (id: string, { withActivity }: { withActivity: boolean }) => {
      await fate.mutations.issue
        .read({
          input: {
            id,
          },
          optimistic: {
            isUnread: false,
          },
          view: withActivity ? IssueView : IssueRowView,
        })
        .catch(() => {});
    },
    readAll: async () =>
      await settle(async () => {
        await unwrapMutation(
          fate.mutations.issue.readAll({
            input: {},
            view: IssuesPageView,
          }),
        );
      }),
    comment: async (input: CommentIssueInput) =>
      await settle(async () => {
        await unwrapMutation(fate.mutations.issue.comment({ input, view: IssueView }));
      }),
    editComment: async (input: EditCommentInput) =>
      await settle(async () => {
        await unwrapMutation(fate.mutations.issue.editComment({ input, view: IssueView }));
      }),
    deleteComment: async (commentId: string) =>
      await settle(async () => {
        await unwrapMutation(
          fate.mutations.issue.deleteComment({
            input: {
              commentId,
            },
            view: IssueView,
          }),
        );
      }),
    eraseComment: async (commentId: string) =>
      await settle(async () => {
        await unwrapMutation(
          fate.mutations.issue.eraseComment({
            input: {
              commentId,
            },
            view: IssueView,
          }),
        );
      }),
    addFile: async (id: string, fileId: string) =>
      await settle(async () => {
        await unwrapMutation(
          fate.mutations.issue.addFile({
            input: {
              id,
              fileId,
            },
            view: IssueView,
          }),
        );
      }),
    removeFile: async (id: string, fileId: string) =>
      await settle(async () => {
        await unwrapMutation(
          fate.mutations.issue.removeFile({
            input: {
              id,
              fileId,
            },
            view: IssueView,
          }),
        );
      }),
    addTender: async (id: string, tenderId: string) =>
      await settle(async () => {
        await unwrapMutation(
          fate.mutations.issue.addTender({
            input: {
              id,
              tenderId,
            },
            view: IssueView,
          }),
        );
      }),
    addVendor: async (id: string, vendor: string) =>
      await settle(async () => {
        await unwrapMutation(
          fate.mutations.issue.addVendor({
            input: {
              id,
              vendor,
            },
            view: IssueView,
          }),
        );
      }),
    removeVendor: async (id: string, vendorId: string) =>
      await settle(async () => {
        await unwrapMutation(
          fate.mutations.issue.removeVendor({
            input: {
              id,
              vendorId,
            },
            view: IssueView,
          }),
        );
      }),
    share: async (id: string, vendorId: string) =>
      await settle(async () => {
        await unwrapMutation(
          fate.mutations.issue.share({
            input: {
              id,
              vendorId,
            },
            view: IssueView,
          }),
        );
      }),
    stopSharing: async (id: string, vendorId: string) =>
      await settle(async () => {
        await unwrapMutation(
          fate.mutations.issue.stopSharing({
            input: {
              id,
              vendorId,
            },
            view: IssueView,
          }),
        );
      }),
    /** Puts it in a project, or takes it out of the one it's in. */
    setProject: async (id: string, projectId: string | null) =>
      await settle(async () => {
        await unwrapMutation(
          fate.mutations.issue.setProject({
            input: {
              id,
              projectId,
            },
            view: IssueView,
          }),
        );
      }),
    /** Resolves to the new one's id, or null when it didn't work. */
    createProject: async (input: CreateProjectInput) => {
      let id: string | null = null;

      await settle(async () => {
        const project: { id: string } = await unwrapMutation(
          fate.mutations.project.create({
            input,
            view: PROJECT_SELECTION,
          }),
        );

        id = project.id;
        await onRefresh();
      });

      return id;
    },
    updateProject: async (input: UpdateProjectInput) =>
      await settle(async () => {
        await unwrapMutation(
          fate.mutations.project.update({
            input,
            view: PROJECT_SELECTION,
          }),
        );
        // Who sees each of its issues may have changed too.
        await onRefresh();
      }),
    removeTender: async (id: string, tenderId: string) =>
      await settle(async () => {
        await unwrapMutation(
          fate.mutations.issue.removeTender({
            input: {
              id,
              tenderId,
            },
            view: IssueView,
          }),
        );
      }),
  };
};

export type IssueActions = ReturnType<typeof useIssueActions>;

const DRAFTS_SELECTION = {
  id: true,
  drafts: true,
} as const;

const PROJECT_SELECTION = {
  id: true,
  name: true,
  isClosed: true,
  vendors: true,
} as const;
