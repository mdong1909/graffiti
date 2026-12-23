import { useIsMounted } from "@graffiti/client/hooks/use-is-mounted.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import type { ExtendedDocumentStatus } from "@graffiti/shared/records/extended-document-status.ts";
import { getPageAfterResize } from "@graffiti/shared/table/rows.ts";
import type { TableSort } from "@graffiti/shared/table/rows.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { findRecipientByEmail, formatSigningLink } from "@graffiti/shared/utils/recipients.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { RecipientStack } from "@graffiti/ui/people/RecipientStack";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import type { TableColumn } from "@graffiti/ui/tables/DataTable";
import { TablePages } from "@graffiti/ui/tables/TablePages";
import { Box } from "@mantine/core";
import { CircleNotchIcon, MagnifyingGlassIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useTransition } from "react";
import type { ReactNode } from "react";
import { match } from "ts-pattern";

import { useSession } from "~/client/auth/session";
import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";
import { formatDocumentPath } from "~/tools/esignature/paths";

import {
  DEFAULT_DOCUMENT_SORT,
  DEFAULT_SORT_DIRECTION,
  DOCUMENT_SORT_KEYS,
} from "../document-sort";
import { DocumentStatusBadge } from "../document-status";
import type { TDocumentRow } from "../records";
import { useDocumentsSearchParams } from "./documents-search-params";
import { DocumentsTableEmptyState } from "./documents-table-empty-state";

import classes from "../../../../client/ui/tables.module.css";

export type DocumentsTableProps = {
  /** Undefined when the list couldn't be read. */
  data?: {
    data: Array<TDocumentRow>;
    count: number;
    perPage: number;
    currentPage: number;
  };
  /** The status filtered by, for what an empty list says. */
  status: ExtendedDocumentStatus;
  selectedIds: ReadonlyArray<string>;
  onSelectedChange: (envelopeIds: ReadonlyArray<string>) => void;
  /** Between the rows and the page controls. */
  selectionBar: ReactNode;
};

export const DocumentsTable = ({
  data,
  status,
  selectedIds,
  onSelectedChange,
  selectionBar,
}: DocumentsTableProps) => {
  const [isPending, startTransition] = useTransition();

  const [{ sortBy, sortDirection }, setSearchParams] = useDocumentsSearchParams();

  const sort: TableSort = {
    key: sortBy ?? DEFAULT_DOCUMENT_SORT,
    isDescending: (sortDirection ?? DEFAULT_SORT_DIRECTION) === "desc",
  };

  const onSortChange = ({ key, isDescending }: TableSort) => {
    startTransition(() => {
      void setSearchParams({
        sortBy: DOCUMENT_SORT_KEYS.find((value) => value === key) ?? null,
        sortDirection: isDescending ? "desc" : "asc",
        page: null,
      });
    });
  };

  const onPaginationChange = (page: number, perPage: number) => {
    startTransition(() => {
      void setSearchParams({
        page,
        perPage,
      });
    });
  };

  return (
    <Box pos="relative">
      <DataTable
        label="Documents"
        columns={COLUMNS}
        rows={(data?.data ?? []).map((row) => ({
          ...row,
          id: row.envelopeId,
        }))}
        getName={(row) => row.title}
        isLinked
        sort={sort}
        onSortChange={onSortChange}
        selectedIds={selectedIds}
        onSelectedChange={onSelectedChange}
        footer={
          <>
            {!data && <EmptyNote icon={WarningCircleIcon}>Something went wrong.</EmptyNote>}
            {data?.count === 0 && <DocumentsTableEmptyState status={status} />}
            {data && data.count > 0 && data.data.length === 0 && (
              <EmptyNote icon={MagnifyingGlassIcon}>No results found</EmptyNote>
            )}

            {selectionBar}

            {data && data.count > 0 && (
              <TablePages
                page={data.currentPage}
                perPage={data.perPage}
                total={data.count}
                onPageChange={(page) => onPaginationChange(page, data.perPage)}
                onPerPageChange={(perPage) =>
                  onPaginationChange(
                    getPageAfterResize(data.currentPage, data.perPage, perPage),
                    perPage,
                  )
                }
              />
            )}
          </>
        }
      />

      {isPending && (
        <div className={classes.loadingOverlay}>
          <CircleNotchIcon size={32} className={classes.spinner} />
        </div>
      )}
    </Box>
  );
};

const TitleCell = ({ row }: { row: TDocumentRow }) => {
  const { user } = useSession();
  const team = useCurrentTeam();

  const recipient = findRecipientByEmail({
    recipients: row.recipients,
    userEmail: user.email,
    teamEmail: hasPermission(team.currentTeamRole, "esignature.send")
      ? team.teamEmail?.email
      : undefined,
  });

  const isOwner = row.user.id === user.id;
  const isRecipient = !!recipient;
  const isCurrentTeamDocument = row.team.id === team.id;

  const formatPath = formatDocumentPath(row.envelopeId);

  return match({
    isOwner,
    isRecipient,
    isCurrentTeamDocument,
  })
    .with({ isOwner: true }, { isCurrentTeamDocument: true }, () => (
      <Link href={toHref(formatPath)} title={row.title} className={classes.titleLink}>
        {row.title}
      </Link>
    ))
    .with({ isRecipient: true }, () => (
      <Link href={`/sign/${recipient?.token}`} title={row.title} className={classes.titleLink}>
        {row.title}
      </Link>
    ))
    .otherwise(() => <span className={classes.titleLink}>{row.title}</span>);
};

const RecipientsCell = ({ row }: { row: TDocumentRow }) => {
  const tokens = new Map(row.recipients.map(({ id, token }) => [id, token]));

  // The server blanks the tokens someone may not have, which leaves no link to copy.
  const getSigningLink = ({ id }: { id: number }) => {
    const token = tokens.get(id);

    return token ? formatSigningLink(token) : null;
  };

  return (
    <RecipientStack
      recipients={row.recipients}
      getSigningLink={row.status === DocumentStatus.PENDING ? getSigningLink : undefined}
    />
  );
};

const SenderCell = ({ name }: { name: string }) => <span title={name}>{name}</span>;

// The server renders this table in UTC; the dates wait for the browser's time zone so hydration matches.
const CreatedCell = ({ createdAt }: { createdAt: Date }) => useIsMounted() && formatDate(createdAt);

const COLUMNS: ReadonlyArray<TableColumn<TDocumentRow & { id: string }>> = [
  {
    key: "title",
    label: "Title",
    isSortable: true,
    minWidth: 200,
    render: (row) => <TitleCell row={row} />,
  },
  {
    key: "status",
    label: "Status",
    isSortable: true,
    width: 110,
    render: (row) => <DocumentStatusBadge status={row.status} size="xs" />,
  },
  {
    key: "recipients",
    label: "Recipients",
    isSortable: true,
    width: 160,
    render: (row) => <RecipientsCell row={row} />,
  },
  {
    key: "sender",
    label: "Sender",
    isSortable: true,
    width: 170,
    render: (row) => <SenderCell name={row.user.name ?? row.user.email} />,
  },
  {
    key: "createdAt",
    label: "Created",
    isSortable: true,
    width: 120,
    render: (row) => <CreatedCell createdAt={row.createdAt} />,
  },
];
