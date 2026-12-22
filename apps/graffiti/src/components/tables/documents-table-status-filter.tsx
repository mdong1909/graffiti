import { STATS_COUNT_CAP } from "@graffiti/shared/constants/document.ts";
import { TeamType } from "@graffiti/shared/records/enums.ts";
import { ExtendedDocumentStatus } from "@graffiti/shared/records/extended-document-status.ts";
import { VisuallyHidden } from "@mantine/core";
import { FunnelSimpleIcon } from "@phosphor-icons/react";
import { useMemo } from "react";

import type { TDocumentStats } from "~/client/envelope/records";
import { DocumentStatus, FRIENDLY_STATUS_MAP } from "~/components/general/document/document-status";
import { FilterPill } from "~/components/general/filter-pill";
import { useOptionalCurrentTeam } from "~/providers/team";
import { useDocumentsSearchParams } from "~/utils/documents-search-params";

import classes from "./tables.module.css";

type DocumentsTableStatusFilterProps = {
  /**
   * Per-status document counts, shown next to each option. When omitted no
   * counts are rendered.
   */
  stats?: TDocumentStats;

  /**
   * The statuses available for selection. Defaults to every status that
   * makes sense for the documents page.
   */
  statuses?: Array<ExtendedDocumentStatus>;
};

export const DocumentsTableStatusFilter = ({
  stats,
  statuses = SELECTABLE_STATUSES,
}: DocumentsTableStatusFilterProps) => {
  const team = useOptionalCurrentTeam();

  const [{ status }, setSearchParams] = useDocumentsSearchParams();

  const selectableStatuses = useMemo(
    () =>
      statuses.filter((value) => {
        if (team?.type === TeamType.PERSONAL) {
          return value !== ExtendedDocumentStatus.INBOX;
        }

        return true;
      }),
    [team?.type, statuses],
  );

  const selectedStatus = useMemo(
    () => selectableStatuses.find((value) => value === status) ?? null,
    [selectableStatuses, status],
  );

  const onChange = (newStatus: string | null) => {
    void setSearchParams({
      status: selectableStatuses.find((value) => value === newStatus) ?? null,
      page: null,
    });
  };

  return (
    <>
      <FilterPill
        icon={FunnelSimpleIcon}
        label="Status"
        value={selectedStatus}
        onChange={onChange}
        selectedLabel={
          selectedStatus && (
            <DocumentStatus status={selectedStatus} className={classes.statusLabel} />
          )
        }
        options={selectableStatuses.map((value) => ({
          value,
          label: <DocumentStatus status={value} />,
          trailing: stats ? formatStatsCount(stats[value]) : undefined,
        }))}
        testId="documents-table-status-filter"
      />

      {/* Visually hidden document counts, for screen readers and tests. */}
      {stats && (
        <VisuallyHidden component="span" data-testid="documents-status-counts">
          {[...selectableStatuses, ExtendedDocumentStatus.ALL].map((value) => (
            <span key={value}>
              {FRIENDLY_STATUS_MAP[value].label}:{" "}
              <span data-testid={`documents-status-count-${value}`}>{stats[value]}</span>
            </span>
          ))}
        </VisuallyHidden>
      )}
    </>
  );
};

const SELECTABLE_STATUSES: Array<ExtendedDocumentStatus> = [
  ExtendedDocumentStatus.INBOX,
  ExtendedDocumentStatus.PENDING,
  ExtendedDocumentStatus.COMPLETED,
  ExtendedDocumentStatus.CANCELLED,
  ExtendedDocumentStatus.DRAFT,
  ExtendedDocumentStatus.REJECTED,
  ExtendedDocumentStatus.EXPIRED,
];

const formatStatsCount = (count: number) => {
  return count >= STATS_COUNT_CAP ? `${STATS_COUNT_CAP.toLocaleString()}+` : count.toString();
};
