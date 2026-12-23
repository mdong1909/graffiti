import { FEEDBACK_KINDS } from "@graffiti/shared/feedback/feedback.ts";
import type { FeedbackKind } from "@graffiti/shared/feedback/feedback.ts";
import { FEEDBACK_KIND_LABELS } from "@graffiti/shared/feedback/labels.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { SkeletonLines } from "@graffiti/ui/loading/Skeletons";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import type { TableColumn } from "@graffiti/ui/tables/DataTable";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { PersonCell } from "@graffiti/ui/tables/PersonCell";
import { TablePages } from "@graffiti/ui/tables/TablePages";
import { Select, Stack, Text } from "@mantine/core";
import { Link } from "@void/react";
import { Suspense, useDeferredValue } from "react";
import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";

import { useUrlFilters } from "~/client/url/use-url-filters";

import { FeedbackKindLabel } from "./feedback-kind";
import {
  adminFeedbackPageRequest,
  AdminFeedbackPageView,
  AdminFeedbackRowListView,
  AdminFeedbackRowView,
  FEEDBACK_URL_FILTERS,
  toFeedbackFilters,
} from "./views";

import classes from "./admin-feedback.module.css";

type FeedbackFilters = ReturnType<typeof toFeedbackFilters>;

/** Everyone's feedback, newest first, to filter by kind and open. */
export const AdminFeedbackList = () => {
  const [searchParams, setSearchParams] = useUrlFilters(FEEDBACK_URL_FILTERS);

  const filters = toFeedbackFilters(searchParams);

  // While the next page loads, the deferred filters keep the last one on screen instead of suspending the table.
  const shownFilters = useDeferredValue(filters);

  return (
    <Stack gap="md">
      <Select
        w={176}
        aria-label="Filter by kind"
        allowDeselect={false}
        data={KIND_OPTIONS}
        value={searchParams.kind ?? ALL_KINDS}
        onChange={(value) =>
          void setSearchParams({
            kind: FEEDBACK_KINDS.find((kind) => kind === value) ?? null,
            page: null,
          })
        }
      />

      <Suspense fallback={<SkeletonLines lines={5} gap={38} />}>
        <FeedbackTable
          filters={shownFilters}
          onPageChange={(page, perPage) =>
            void setSearchParams({
              page,
              perPage,
            })
          }
        />
      </Suspense>
    </Stack>
  );
};

type FeedbackTableProps = {
  filters: FeedbackFilters;
  onPageChange: (page: number, perPage: number) => void;
};

const FeedbackTable = ({ filters, onPageChange }: FeedbackTableProps) => {
  const { adminFeedbackPage: pageRef } = usePageRequest(adminFeedbackPageRequest(filters));

  const page = useView(AdminFeedbackPageView, pageRef);
  const [items = []] = useListView(AdminFeedbackRowListView, page?.feedback);
  const rows = useViews(
    AdminFeedbackRowView,
    items.map(({ node }) => node),
  );

  if (!page || rows.length === 0) {
    return <EmptyNote bordered>No feedback yet</EmptyNote>;
  }

  return (
    <DataTable
      label="Feedback"
      columns={COLUMNS}
      rows={rows}
      footer={
        <TablePages
          page={page.currentPage}
          perPage={page.perPage}
          total={page.count}
          onPageChange={(nextPage) => onPageChange(nextPage, page.perPage)}
          onPerPageChange={(perPage) => onPageChange(1, perPage)}
        />
      }
    />
  );
};

type FeedbackRow = {
  id: string;
  kind: FeedbackKind;
  message: string;
  pageTitle: string | null;
  senderName: string | null;
  senderEmail: string;
  createdAt: string;
};

const COLUMNS: ReadonlyArray<TableColumn<FeedbackRow>> = [
  {
    key: "message",
    label: "Message",
    minWidth: 200,
    render: ({ id, message }) => (
      <Link href={`/admin/feedback/${id}`} className={classes.message}>
        {message}
      </Link>
    ),
  },
  {
    key: "kind",
    label: "Kind",
    minWidth: 110,
    render: ({ kind }) => <FeedbackKindLabel kind={kind} />,
  },
  {
    key: "sender",
    label: "From",
    minWidth: 190,
    render: ({ senderName, senderEmail }) => (
      <PersonCell name={senderName || senderEmail} detail={senderName ? senderEmail : undefined} />
    ),
  },
  {
    key: "page",
    label: "Page",
    minWidth: 120,
    render: ({ pageTitle }) =>
      pageTitle ? <Text size="sm">{pageTitle}</Text> : <NoValue>Not sent</NoValue>,
  },
  {
    key: "createdAt",
    label: "Sent",
    minWidth: 110,
    render: ({ createdAt }) => formatDate(createdAt),
  },
];

const ALL_KINDS = "ALL";

const KIND_OPTIONS = [
  { value: ALL_KINDS, label: "All feedback" },
  ...FEEDBACK_KINDS.map((kind) => ({
    value: kind,
    label: FEEDBACK_KIND_LABELS[kind].label,
  })),
];
