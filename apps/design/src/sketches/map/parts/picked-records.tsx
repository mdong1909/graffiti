import type { Picked } from "@graffiti/shared/estate-map/estate.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { CheckCircleIcon } from "@phosphor-icons/react";

import { formatShortDay } from "../../../estate/days";
import { TODAY } from "../../files/parts/filed-contracts";
import { STATUS_NAMES } from "../../issues/parts/use-issues";
import { EventRows } from "../../maintenance/parts/event-rows";
import type { EstateRecords } from "./kestrel-gardens";
import { findEquipment } from "./map-equipment";

type PickedRecordsProps = {
  picked: Picked;
  records: EstateRecords;
};

/** What the other tools know about what's picked on the map. */
export const PickedRecords = ({ picked, records }: PickedRecordsProps) => {
  if (picked.kind === "marker") {
    return <EquipmentRecords id={picked.marker.equipmentId} />;
  }

  const { issues = [], files = [] } = records[picked.id] ?? {};

  return (
    <>
      <OpenIssues issues={issues} />
      {files.length > 0 && (
        <Section title="Files">
          <RowList bordered>
            {files.map((name) => (
              <ListRow key={name} title={name} />
            ))}
          </RowList>
        </Section>
      )}
    </>
  );
};

const EquipmentRecords = ({ id }: { id: string | undefined }) => {
  const equipment = findEquipment(id);

  if (!equipment) {
    return null;
  }

  const { vendor, lastDone, next, problems } = equipment;

  return (
    <>
      <FactGrid
        groups={[
          [
            { label: "Last done", value: lastDone && formatShortDay(lastDone.on, TODAY) },
            { label: "Vendor", value: vendor || null },
          ],
        ]}
      />
      {next.length > 0 && (
        <Section title="Next">
          <EventRows about="day" events={next} />
        </Section>
      )}
      <OpenIssues
        issues={problems.map(({ number, title, status }) => ({
          id: number,
          title,
          note: STATUS_NAMES[status].toLowerCase(),
        }))}
      />
    </>
  );
};

type OpenIssuesProps = {
  issues: ReadonlyArray<{ id: number; title: string; note: string }>;
};

const OpenIssues = ({ issues }: OpenIssuesProps) => (
  <Section title="Open issues">
    {issues.length === 0 ? (
      <EmptyNote bordered icon={CheckCircleIcon} color="positive">
        Nothing is open here
      </EmptyNote>
    ) : (
      <RowList bordered>
        {issues.map(({ id, title, note }) => (
          <ListRow key={id} title={title} summary={`Issue ${id}, ${note}`} />
        ))}
      </RowList>
    )}
  </Section>
);
