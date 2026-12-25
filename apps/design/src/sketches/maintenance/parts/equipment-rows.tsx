import { Badge } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";

import type { Issue } from "../../issues/parts/estate-issues";
import { EQUIPMENT, formatEventDay, getEventBadge, listNext } from "./estate-equipment";
import type { TimelineEvent } from "./estate-equipment";

type EquipmentRowsProps = {
  /** Shows the ones with these words in their name, place or vendor. */
  words: string;
  events: ReadonlyArray<TimelineEvent>;
  issues: ReadonlyArray<Issue>;
  onOpen: (id: string) => void;
};

/** Every item from A to Z, with what's next for it. */
export const EquipmentRows = ({ words, events, issues, onOpen }: EquipmentRowsProps) => {
  const shown = EQUIPMENT.filter(({ name, location, vendor }) =>
    `${name} ${location} ${vendor}`.toLowerCase().includes(words.trim().toLowerCase()),
  );

  if (shown.length === 0) {
    return (
      <EmptyNote icon={MagnifyingGlassIcon} bordered>
        Nothing matches
      </EmptyNote>
    );
  }

  return (
    <RowList bordered>
      {shown.map(({ id, name, location, vendor }) => {
        const next = listNext(events, id).find(({ state }) => state !== "ends");
        const problems = listProblems(issues, id).length;

        return (
          <ListRow
            key={id}
            title={name}
            summary={[location, vendor].filter((part) => part !== "").join(" · ")}
            time={next && formatEventDay(next)}
            status={<EquipmentState next={next} problems={problems} />}
            onClick={() => onOpen(id)}
          />
        );
      })}
    </RowList>
  );
};

type EquipmentStateProps = {
  next: TimelineEvent | undefined;
  problems: number;
};

/** Overdue servicing before open issues, since one badge is all a row has room for. */
const EquipmentState = ({ next, problems }: EquipmentStateProps) => {
  const badge = next?.state === "overdue" ? getEventBadge(next) : null;

  if (badge) {
    return (
      <Badge tone={badge.tone} size="xs">
        {badge.label}
      </Badge>
    );
  }

  return (
    problems > 0 && (
      <Badge tone="info" size="xs">
        {problems === 1 ? "1 open issue" : `${problems} open issues`}
      </Badge>
    )
  );
};

/** Its open issues, apart from regular servicing. */
export const listProblems = (issues: ReadonlyArray<Issue>, equipmentId: string) =>
  issues.filter(
    ({ status, visit, equipmentIds }) =>
      status !== "done" && visit === null && equipmentIds.includes(equipmentId),
  );
