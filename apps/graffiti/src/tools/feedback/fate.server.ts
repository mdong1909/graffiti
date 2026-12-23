import { FEEDBACK_KINDS } from "@graffiti/shared/feedback/feedback.ts";
import type { FeedbackKind } from "@graffiti/shared/feedback/feedback.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { createPageId } from "../../server/fate/admin/page-id";
import { fateType } from "../../server/fate/define";
import { findFeedback, getFeedback } from "./storage.server";
import type { FeedbackWithSender } from "./storage.server";

type AdminFeedbackFileRecord = {
  id: number;
  name: string;
  type: string;
  size: number;
  isScreenshot: boolean;
};

export const adminFeedbackFileDataView = dataView<AdminFeedbackFileRecord>("AdminFeedbackFile")({
  id: true,
  name: true,
  type: true,
  size: true,
  isScreenshot: true,
});

export type AdminFeedbackFile = Entity<typeof adminFeedbackFileDataView, "AdminFeedbackFile">;

type AdminFeedbackRecord = {
  id: string;
  kind: FeedbackKind;
  message: string;
  pageTitle: string | null;
  pagePath: string | null;
  sectionTitle: string | null;
  sectionAnchor: string | null;
  /**
   * What was sent with it (`FeedbackContext`), as JSON.
   */
  context: string;
  senderId: number;
  senderName: string | null;
  senderEmail: string;
  /**
   * ISO time.
   */
  createdAt: string;
  /**
   * ISO time. Null while it still has every file it was sent with.
   */
  filesDeletedAt: string | null;
  files: Array<AdminFeedbackFileRecord>;
};

export const adminFeedbackDataView = dataView<AdminFeedbackRecord>("AdminFeedback")({
  id: true,
  kind: true,
  message: true,
  pageTitle: true,
  pagePath: true,
  sectionTitle: true,
  sectionAnchor: true,
  context: true,
  senderId: true,
  senderName: true,
  senderEmail: true,
  createdAt: true,
  filesDeletedAt: true,
  files: list(adminFeedbackFileDataView),
});

export type AdminFeedback = Entity<
  typeof adminFeedbackDataView,
  "AdminFeedback",
  { files: Array<AdminFeedbackFile> }
>;

type AdminFeedbackPageRecord = {
  id: string;
  feedback: Array<AdminFeedbackRecord>;
  count: number;
  currentPage: number;
  perPage: number;
};

export const adminFeedbackPageDataView = dataView<AdminFeedbackPageRecord>("AdminFeedbackPage")({
  id: true,
  feedback: list(adminFeedbackDataView),
  count: true,
  currentPage: true,
  perPage: true,
});

export type AdminFeedbackPage = Entity<
  typeof adminFeedbackPageDataView,
  "AdminFeedbackPage",
  { feedback: Array<AdminFeedback> }
>;

const feedbackPageId = createPageId(
  z.object({
    kind: z.enum(FEEDBACK_KINDS).optional().catch(undefined),
    page: z.number().int().min(1).optional().catch(undefined),
    perPage: z.number().int().min(1).max(100).optional().catch(undefined),
  }),
);

const toRecord = (row: FeedbackWithSender): AdminFeedbackRecord => ({
  id: row.id,
  kind: row.kind,
  message: row.message,
  pageTitle: row.page?.title ?? null,
  pagePath: row.page?.path ?? null,
  sectionTitle: row.section?.title ?? null,
  sectionAnchor: row.section?.anchor ?? null,
  context: JSON.stringify(row.context),
  senderId: row.sender.id,
  senderName: row.sender.name,
  senderEmail: row.sender.email,
  createdAt: row.createdAt.toISOString(),
  filesDeletedAt: row.filesDeletedAt?.toISOString() ?? null,
  files: row.files.map(({ id, name, type, size, isScreenshot }) => ({
    id,
    name,
    type,
    size,
    isScreenshot,
  })),
});

export const adminFeedbackFileType = fateType<AdminFeedbackFileRecord>({
  view: adminFeedbackFileDataView,
  byIds: async () => [],
});

export const adminFeedbackType = fateType<AdminFeedbackRecord>({
  view: adminFeedbackDataView,
  byIds: async ({ ids }) => {
    const rows = await Promise.all(ids.map(async (id) => await getFeedback(id)));

    return rows.filter((row) => row !== undefined).map(toRecord);
  },
  root: {
    name: "adminFeedback",
    id: (_ctx, args) => (typeof args?.id === "string" ? args.id : null),
  },
});

export const adminFeedbackPageType = fateType<AdminFeedbackPageRecord>({
  view: adminFeedbackPageDataView,
  byIds: async ({ ids }) => {
    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = feedbackPageId.parse(id);

        if (!filters) {
          return null;
        }

        const { data, ...page } = await findFeedback(filters);

        return {
          id,
          ...page,
          feedback: data.map(toRecord),
        };
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: "adminFeedbackPage",
    id: (_ctx, args) => feedbackPageId.fromArgs(args),
  },
});

export default [adminFeedbackFileType, adminFeedbackType, adminFeedbackPageType];
