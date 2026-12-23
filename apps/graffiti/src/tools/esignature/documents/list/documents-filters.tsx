import { STATS_COUNT_CAP } from "@graffiti/shared/constants/document.ts";
import { ExtendedDocumentStatus } from "@graffiti/shared/records/extended-document-status.ts";
import { FilterButtons } from "@graffiti/ui/FilterButtons";
import type { FilterButtonOption } from "@graffiti/ui/FilterButtons";
import { VisuallyHidden } from "@mantine/core";
import { FunnelSimpleIcon, UserIcon } from "@phosphor-icons/react";
import { Suspense } from "react";
import { useListView, useRequest, useView, useViews } from "react-fate";

import {
  TeamMemberListView,
  TeamMemberView,
  TeamWithMembersView,
  teamWithMembersRequest,
} from "~/client/team/views";

import { FRIENDLY_STATUS_MAP } from "../document-status";
import type { TDocumentStats } from "../records";
import { fromPeriodWindow, PERIOD_WINDOWS, toPeriodWindow } from "./documents-period";
import { useDocumentsSearchParams } from "./documents-search-params";

type DocumentsFiltersProps = {
  /** How many documents each status has, shown beside it. */
  stats: TDocumentStats;
};

/** Narrows the documents list by its status, who sent it and when it was created. All of it is in the address. */
export const DocumentsFilters = ({ stats }: DocumentsFiltersProps) => (
  <>
    <Suspense fallback={<FilterBar stats={stats} senders={[]} />}>
      <FilterBarWithSenders stats={stats} />
    </Suspense>

    {/* For screen readers and tests: the menu shows the counts only while it's open. */}
    <VisuallyHidden component="span" data-testid="documents-status-counts">
      {[...STATUSES, ExtendedDocumentStatus.ALL].map((value) => (
        <span key={value}>
          {FRIENDLY_STATUS_MAP[value].label}:{" "}
          <span data-testid={`documents-status-count-${value}`}>{stats[value]}</span>
        </span>
      ))}
    </VisuallyHidden>
  </>
);

type FilterBarProps = DocumentsFiltersProps & {
  senders: ReadonlyArray<FilterButtonOption>;
};

const FilterBarWithSenders = ({ stats }: DocumentsFiltersProps) => {
  const { team: teamRef } = useRequest(teamWithMembersRequest());
  const team = useView(TeamWithMembersView, teamRef);
  const [items = []] = useListView(TeamMemberListView, team?.members);
  const members = useViews(
    TeamMemberView,
    items.map(({ node }) => node),
  );

  return (
    <FilterBar
      stats={stats}
      senders={members.map((member) => ({
        value: member.userId.toString(),
        label: member.name ?? member.email,
      }))}
    />
  );
};

const FilterBar = ({ stats, senders }: FilterBarProps) => {
  const [{ status, period, senderIds }, setSearchParams] = useDocumentsSearchParams();

  return (
    <FilterButtons
      filters={[
        {
          label: "Status",
          icon: FunnelSimpleIcon,
          options: STATUSES.map((value) => ({
            value,
            label: FRIENDLY_STATUS_MAP[value].label,
            count: formatCount(stats[value]),
          })),
          value: status ? [status] : [],
          onChange: ([picked]) => {
            void setSearchParams({
              status: STATUSES.find((each) => each === picked) ?? null,
              page: null,
            });
          },
        },
        {
          label: "Sender",
          icon: UserIcon,
          options: senders,
          value: (senderIds ?? []).map(String),
          onChange: (picked) => {
            void setSearchParams({
              senderIds: picked.map(Number),
              page: null,
            });
          },
          isMultiple: true,
        },
      ]}
      dates={{
        presets: PERIOD_WINDOWS,
        value: toPeriodWindow(period),
        onChange: (window) => {
          void setSearchParams({
            period: fromPeriodWindow(window),
            page: null,
          });
        },
      }}
    />
  );
};

const formatCount = (count: number) =>
  count >= STATS_COUNT_CAP ? `${STATS_COUNT_CAP.toLocaleString("en-US")}+` : count;

const STATUSES: ReadonlyArray<ExtendedDocumentStatus> = [
  ExtendedDocumentStatus.INBOX,
  ExtendedDocumentStatus.DRAFT,
  ExtendedDocumentStatus.PENDING,
  ExtendedDocumentStatus.EXPIRED,
  ExtendedDocumentStatus.COMPLETED,
  ExtendedDocumentStatus.REJECTED,
  ExtendedDocumentStatus.CANCELLED,
];
