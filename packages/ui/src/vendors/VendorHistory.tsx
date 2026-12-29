import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import type { VendorHistoryEntry, VendorHistoryKind } from "@graffiti/shared/vendors/vendor.ts";
import {
  ClockCounterClockwiseIcon,
  FilePdfIcon,
  FolderIcon,
  GavelIcon,
  ListChecksIcon,
  SignatureIcon,
  ToolboxIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { Fragment, useState } from "react";

import { Badge } from "../Badge.tsx";
import { DayDivider } from "../DayDivider.tsx";
import { EmptyNote } from "../EmptyNote.tsx";
import { ListRow } from "../ListRow.tsx";
import { Mark } from "../Mark.tsx";
import type { MarkColor } from "../Mark.tsx";
import { RowList } from "../RowList.tsx";
import { Section } from "../Section.tsx";
import { ShowMoreRow } from "../ShowMoreRow.tsx";

/** Everything a vendor was part of: what's open now, then what's finished under the year it started. */
export const VendorHistory = ({ history }: { history: ReadonlyArray<VendorHistoryEntry> }) => {
  const [showsAll, setShowsAll] = useState(false);
  const open = history.filter(({ isOpen }) => isOpen);
  const past = history.filter(({ isOpen }) => !isOpen);
  const shown = showsAll ? past : past.slice(0, SHOWN_AT_FIRST);
  const years = [...new Set(shown.map(({ day }) => day.slice(0, 4)))];

  return (
    <>
      {open.length > 0 && (
        <Section title="Open now">
          <RowList divided={false}>
            {open.map((entry) => (
              <VendorHistoryRow key={`${entry.kind}:${entry.id}`} entry={entry} />
            ))}
          </RowList>
        </Section>
      )}
      {(past.length > 0 || open.length === 0) && (
        <Section title="History">
          {past.length > 0 ? (
            <RowList divided={false}>
              {years.map((year) => (
                <Fragment key={year}>
                  <DayDivider>{year}</DayDivider>
                  {shown
                    .filter(({ day }) => day.startsWith(year))
                    .map((entry) => (
                      <VendorHistoryRow key={`${entry.kind}:${entry.id}`} entry={entry} />
                    ))}
                </Fragment>
              ))}
              {past.length > shown.length && (
                <ShowMoreRow count={past.length - shown.length} onShow={() => setShowsAll(true)} />
              )}
            </RowList>
          ) : (
            <EmptyNote icon={ClockCounterClockwiseIcon}>
              Its contracts, bids, issues, projects and equipment will show here.
            </EmptyNote>
          )}
        </Section>
      )}
    </>
  );
};

export const VendorHistoryRow = ({ entry }: { entry: VendorHistoryEntry }) => {
  const { kind, title, day, href, status } = entry;
  const { icon, color, label } = KINDS[kind];

  return (
    <ListRow
      href={href}
      mark={<Mark color={color} icon={icon} />}
      title={title}
      summary={label}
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

const KINDS: Record<VendorHistoryKind, { label: string; icon: Icon; color: MarkColor }> = {
  contract: { label: "Contract", icon: SignatureIcon, color: "violet" },
  tender: { label: "Tender", icon: GavelIcon, color: "teal" },
  issue: { label: "Issue", icon: ListChecksIcon, color: "indigo" },
  project: { label: "Project", icon: FolderIcon, color: "indigo" },
  equipment: { label: "Equipment", icon: ToolboxIcon, color: "green" },
  document: { label: "Document", icon: FilePdfIcon, color: "orange" },
};
