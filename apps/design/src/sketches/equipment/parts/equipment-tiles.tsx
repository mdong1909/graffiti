import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { IconCount } from "@graffiti/ui/IconCount";
import { Mark } from "@graffiti/ui/Mark";
import { Tile } from "@graffiti/ui/Tile";
import { Tiles } from "@graffiti/ui/Tiles";
import { Text } from "@mantine/core";
import { ListChecksIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";

import type { Issue } from "../../issues/parts/estate-issues";
import {
  describeEquipment,
  EQUIPMENT,
  hasOverdue,
  matchesWords,
  splitIssues,
} from "./estate-equipment";

type EquipmentTilesProps = {
  /** Shows the ones with these words in their name, place, vendor or items. */
  words: string;
  issues: ReadonlyArray<Issue>;
  onOpen: (id: string) => void;
};

/** A tile for each thing, or for all the ones of a kind, drawn as Recent is on Gravity's homepage. */
export const EquipmentTiles = ({ words, issues, onOpen }: EquipmentTilesProps) => {
  const shown = EQUIPMENT.filter((equipment) => matchesWords(equipment, words));

  if (shown.length === 0) {
    return (
      <EmptyNote icon={MagnifyingGlassIcon} bordered>
        Nothing matches
      </EmptyNote>
    );
  }

  return (
    <Tiles>
      {shown.map((equipment) => {
        const { open } = splitIssues(issues, {
          equipment,
          item: null,
        });

        return (
          <Tile
            key={equipment.id}
            mark={<Mark color="green" icon={equipment.icon} />}
            name={equipment.name}
            meta={describeEquipment(equipment)}
            metaLines={2}
            badge={open.length > 0 && <OpenIssues issues={open} />}
            onClick={() => onOpen(equipment.id)}
          />
        );
      })}
    </Tiles>
  );
};

/** How many issues are open, in red when one of them is overdue. Nothing without any. */
export const OpenIssues = ({ issues }: { issues: ReadonlyArray<Issue> }) => {
  if (issues.length === 0) {
    return null;
  }

  const isLate = hasOverdue(issues);
  const label = issues.length === 1 ? "1 open issue" : `${issues.length} open issues`;

  return (
    <Text span size="xs" c={isLate ? "var(--mantine-color-red-text)" : "dimmed"}>
      <IconCount
        icon={ListChecksIcon}
        count={issues.length}
        label={isLate ? `${label}, overdue` : label}
      />
    </Text>
  );
};
