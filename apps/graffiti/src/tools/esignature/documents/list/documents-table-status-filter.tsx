import { STATS_COUNT_CAP } from "@graffiti/shared/constants/document.ts";
import { ExtendedDocumentStatus } from "@graffiti/shared/records/extended-document-status.ts";
import { VisuallyHidden } from "@mantine/core";
import { FunnelSimpleIcon } from "@phosphor-icons/react";
import { useMemo } from "react";

import { DocumentStatus, FRIENDLY_STATUS_MAP } from "../document-status";
import type { TDocumentStats } from "../records";
import { useDocumentsSearchParams } from "./documents-search-params";
import { FilterPill } from "./filter-pill";

import classes from "../../../../client/ui/tables.module.css";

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
  const [{ status }, setSearchParams] = useDocumentsSearchParams();

  const selectedStatus = useMemo(
    () => statuses.find((value) => value === status) ?? null,
    [statuses, status],
  );

  const onChange = (newStatus: string | null) => {
    void setSearchParams({
      status: statuses.find((value) => value === newStatus) ?? null,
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
        options={statuses.map((value) => ({
          value,
          label: <DocumentStatus status={value} />,
          trailing: stats ? formatStatsCount(stats[value]) : undefined,
        }))}
        testId="documents-table-status-filter"
      />

      {/* Visually hidden document counts, for screen readers and tests. */}
      {stats && (
        <VisuallyHidden component="span" data-testid="documents-status-counts">
          {[...statuses, ExtendedDocumentStatus.ALL].map((value) => (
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
