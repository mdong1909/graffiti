import { FEEDBACK_KINDS } from "@graffiti/shared/feedback/feedback.ts";
import type { FeedbackKind } from "@graffiti/shared/feedback/feedback.ts";
import { ZUrlSearchParamsSchema } from "@graffiti/shared/types/search-params.ts";
import { view } from "react-fate";

import { urlInteger, urlLiteral } from "../../client/url/use-url-filters";
import type { UrlFilterValues } from "../../client/url/use-url-filters";
import type {
  AdminFeedback,
  AdminFeedbackFile,
  AdminFeedbackPage,
  SentFeedback,
} from "../../server/fate/server";

export const SentFeedbackView = view<SentFeedback>()({
  id: true,
  url: true,
});

export const AdminFeedbackRowView = view<AdminFeedback>()({
  id: true,
  kind: true,
  message: true,
  pageTitle: true,
  senderName: true,
  senderEmail: true,
  createdAt: true,
});

export const AdminFeedbackRowListView = {
  items: {
    node: AdminFeedbackRowView,
  },
} as const;

export const AdminFeedbackPageView = view<AdminFeedbackPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  feedback: AdminFeedbackRowListView,
});

export const AdminFeedbackFileView = view<AdminFeedbackFile>()({
  id: true,
  name: true,
  type: true,
  size: true,
});

export const AdminFeedbackFileListView = {
  items: {
    node: AdminFeedbackFileView,
  },
} as const;

export const AdminFeedbackView = view<AdminFeedback>()({
  id: true,
  kind: true,
  message: true,
  pageTitle: true,
  pagePath: true,
  sectionTitle: true,
  context: true,
  senderId: true,
  senderName: true,
  senderEmail: true,
  createdAt: true,
  filesDeletedAt: true,
  files: AdminFeedbackFileListView,
});

type FeedbackFilters = {
  kind?: FeedbackKind;
  page?: number;
  perPage?: number;
};

/** A page of everyone's feedback, for admins. */
export const adminFeedbackPageRequest = ({ kind, page, perPage }: FeedbackFilters) =>
  ({
    adminFeedbackPage: {
      args: {
        kind,
        page,
        perPage,
      },
      view: AdminFeedbackPageView,
    },
  }) as const;

/** One feedback, or null when there is none with that id. */
export const adminFeedbackRequest = (id: string) =>
  ({
    adminFeedback: {
      args: {
        id,
      },
      view: AdminFeedbackView,
    },
  }) as const;

export const FEEDBACK_URL_FILTERS = {
  kind: urlLiteral(FEEDBACK_KINDS),
  page: urlInteger,
  perPage: urlInteger,
};

/** The list's filters from its URL. A hand-edited page falls back to the default. */
export const toFeedbackFilters = ({
  kind,
  page,
  perPage,
}: UrlFilterValues<typeof FEEDBACK_URL_FILTERS>): FeedbackFilters => {
  const pagination = ZUrlSearchParamsSchema.parse({
    page: page ?? undefined,
    perPage: perPage ?? undefined,
  });

  return {
    kind: kind ?? undefined,
    page: pagination.page,
    perPage: pagination.perPage,
  };
};
