import { ZUrlSearchParamsSchema } from "@graffiti/shared/types/search-params.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { AppLink } from "@graffiti/ui/AppLink";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { DateTime } from "luxon";
import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { DataTable } from "~/client/ui/data-table";
import type { DataTableColumnDef } from "~/client/ui/data-table";
import { DataTablePagination } from "~/client/ui/data-table-pagination";
import { formatFilePath } from "~/tools/files/paths";
import { formatIssuePath } from "~/tools/issues/paths";

import { useSearchParams } from "../url/use-search-params";
import { useUpdateSearchParams } from "../url/use-update-search-params";
import { AiReadListView, AiReadsPageView, aiReadsRequest, AiReadView } from "./views";

/** What everyone's AI apps did in the last 90 days, newest first. */
export const AiReadsTable = ({ mode }: { mode: FatePageMode }) => {
  const [searchParams] = useSearchParams();
  const updateSearchParams = useUpdateSearchParams();
  const { timeZone } = useTimeClock();

  const { page, perPage } = ZUrlSearchParamsSchema.parse(Object.fromEntries(searchParams ?? []));
  const { aiReads: ref } = usePageRequest(aiReadsRequest({ page, perPage }), { mode });
  const readsPage = useView(AiReadsPageView, ref);
  const [items = []] = useListView(AiReadListView, readsPage?.reads);
  const reads = useViews(
    AiReadView,
    items.map(({ node }) => node),
  );

  const columns = [
    {
      header: "Date",
      accessorKey: "createdAt",
      cell: ({ row }) =>
        formatDate(row.original.createdAt, { ...DateTime.DATETIME_SHORT, timeZone }),
    },
    {
      header: "Person",
      accessorKey: "personName",
      cell: ({ row }) => row.original.personName ?? "Someone",
    },
    {
      header: "App",
      accessorKey: "appName",
    },
    {
      header: "What it did",
      cell: ({ row }) => <WhatItDid read={row.original} />,
    },
  ] satisfies Array<DataTableColumnDef<(typeof reads)[number]>>;

  return (
    <DataTable
      columns={columns}
      data={[...reads]}
      perPage={readsPage?.perPage ?? 20}
      currentPage={readsPage?.currentPage ?? 1}
      totalPages={readsPage?.totalPages ?? 1}
      onPaginationChange={(nextPage, nextPerPage) =>
        updateSearchParams({ page: nextPage, perPage: nextPerPage })
      }
    >
      {(table) => <DataTablePagination table={table} />}
    </DataTable>
  );
};

type ReadProps = {
  read: {
    tool: string;
    fileId: string | null;
    fileName: string | null;
    issueNumber: number | null;
    issueTitle: string | null;
  };
};

const WhatItDid = ({ read: { tool, fileId, fileName, issueNumber, issueTitle } }: ReadProps) => {
  if (fileId) {
    return fileName === null ? (
      "Opened a file that was deleted since"
    ) : (
      <>
        Opened <AppLink href={formatFilePath(fileId)}>{fileName}</AppLink>
      </>
    );
  }

  if (issueNumber !== null) {
    return (
      <>
        Opened <AppLink href={formatIssuePath(issueNumber)}>Issue {issueNumber}</AppLink>:{" "}
        {issueTitle}
      </>
    );
  }

  return WHAT_TOOLS_DO[tool] ?? tool;
};

const WHAT_TOOLS_DO: Record<string, string | undefined> = {
  search: "Searched",
  list_files: "Listed files",
  list_issues: "Listed issues",
  recent_updates: "Read recent updates",
};
