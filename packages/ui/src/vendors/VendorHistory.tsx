import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import type { VendorHistoryEntry, VendorHistoryKind } from "@graffiti/shared/vendors/vendor.ts";
import {
  ClockCounterClockwiseIcon,
  FilePdfIcon,
  FunnelSimpleIcon,
  GavelIcon,
  ListChecksIcon,
  SignatureIcon,
  ToolboxIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";

import { Badge } from "../Badge.tsx";
import { EmptyNote } from "../EmptyNote.tsx";
import { FilterButtons } from "../FilterButtons.tsx";
import { ListRow } from "../ListRow.tsx";
import { Mark } from "../Mark.tsx";
import type { MarkColor } from "../Mark.tsx";
import { RowList } from "../RowList.tsx";
import { Section } from "../Section.tsx";
import { ShowMoreRow } from "../ShowMoreRow.tsx";

/** Everything a vendor was part of, the latest first, to narrow to some kinds. */
export const VendorHistory = ({ history }: { history: ReadonlyArray<VendorHistoryEntry> }) => {
  const [picked, setPicked] = useState<ReadonlyArray<string>>([]);
  const [showsAll, setShowsAll] = useState(false);
  const matching = history.filter(({ kind }) => picked.length === 0 || picked.includes(kind));
  const shown = showsAll ? matching : matching.slice(0, SHOWN_AT_FIRST);

  return (
    <Section
      title="History"
      action={
        history.length > 0 && (
          <FilterButtons
            filters={[
              {
                label: "Kind",
                icon: FunnelSimpleIcon,
                options: Object.entries(KINDS).map(([value, { label }]) => ({
                  value,
                  label,
                  count: history.filter(({ kind }) => kind === value).length,
                })),
                value: picked,
                onChange: setPicked,
                isMultiple: true,
              },
            ]}
          />
        )
      }
    >
      {shown.length > 0 ? (
        <RowList bordered>
          {shown.map((entry) => (
            <VendorHistoryRow key={`${entry.kind}:${entry.id}`} entry={entry} />
          ))}
          {matching.length > shown.length && (
            <ShowMoreRow count={matching.length - shown.length} onShow={() => setShowsAll(true)} />
          )}
        </RowList>
      ) : (
        <EmptyNote icon={ClockCounterClockwiseIcon} bordered>
          {history.length > 0
            ? "Nothing of this kind"
            : "Nothing yet. Its contracts, bids, issues and equipment will show here."}
        </EmptyNote>
      )}
    </Section>
  );
};

export const VendorHistoryRow = ({ entry }: { entry: VendorHistoryEntry }) => {
  const { kind, title, day, href, status } = entry;
  const { icon, color, one } = KINDS[kind];

  return (
    <ListRow
      href={href}
      mark={<Mark color={color} icon={icon} />}
      title={title}
      summary={one}
      time={formatDay(day)}
      status={
        status ? (
          <Badge tone={status.tone} size="xs">
            {status.label}
          </Badge>
        ) : undefined
      }
    />
  );
};

const SHOWN_AT_FIRST = 20;

const KINDS: Record<
  VendorHistoryKind,
  { label: string; one: string; icon: Icon; color: MarkColor }
> = {
  contract: { label: "Contracts", one: "Contract", icon: SignatureIcon, color: "violet" },
  tender: { label: "Tenders", one: "Tender", icon: GavelIcon, color: "teal" },
  issue: { label: "Issues", one: "Issue", icon: ListChecksIcon, color: "indigo" },
  equipment: { label: "Equipment", one: "Equipment", icon: ToolboxIcon, color: "green" },
  document: { label: "Documents", one: "Document", icon: FilePdfIcon, color: "orange" },
};
