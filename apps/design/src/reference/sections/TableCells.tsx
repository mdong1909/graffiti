import { ChangeCell } from "@graffiti/ui/tables/ChangeCell";
import { DeadlineCell } from "@graffiti/ui/tables/DeadlineCell";
import { FileCell } from "@graffiti/ui/tables/FileCell";
import { MoneyCell } from "@graffiti/ui/tables/MoneyCell";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { PersonCell } from "@graffiti/ui/tables/PersonCell";
import { ProgressCell } from "@graffiti/ui/tables/ProgressCell";
import { RowActions } from "@graffiti/ui/tables/RowActions";
import type { RowIconAction, RowMenuAction } from "@graffiti/ui/tables/RowActions";
import { useNow } from "@graffiti/ui/TimeProvider";
import { Stack } from "@mantine/core";
import {
  CopyIcon,
  DownloadSimpleIcon,
  HourglassSimpleLowIcon,
  PencilSimpleIcon,
  PenNibIcon,
  TextboxIcon,
  TrashIcon,
} from "@phosphor-icons/react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const DAY_MS = 24 * 60 * 60 * 1000;

/** One way to show each kind of value, so every table reads alike. */
export const TableCells = () => (
  <Stack gap={48}>
    <SectionHeader
      title="Table cells"
      description="One way to show each kind of value, so every table reads alike. They go in a column’s render."
      entries={[
        "PersonCell",
        "MoneyCell",
        "DeadlineCell",
        "ProgressCell",
        "ChangeCell",
        "FileCell",
        "RowActions",
        "NoValue",
      ]}
    />

    <Entry
      name="PersonCell"
      from="@graffiti/ui/tables/PersonCell"
      purpose="Someone outside the app, like a vendor’s contact, with their part in it. Someone with an account is a PersonName, except in a table that lists accounts."
      props={[["src", "their picture; without one they get their initials"]]}
    >
      <Variant label="With their part">
        <PersonCell name="Namey McFakerson" detail="Managing agent" />
      </Variant>
      <Variant label="Name only">
        <PersonCell name="Lee Lorem" />
      </Variant>
    </Entry>

    <Entry
      name="MoneyCell"
      from="@graffiti/ui/tables/MoneyCell"
      purpose="An amount in dollars, in a column that’s isNumber. In a sentence, use formatMoney."
      props={[
        ["hasCents", "for a bill, not a yearly cost"],
        ["problem", "what’s wrong with it, in a word"],
      ]}
    >
      <Variant label="A yearly cost">
        <MoneyCell amount={184_800} />
      </Variant>
      <Variant label="A bill with a problem">
        <MoneyCell amount={1240.5} hasCents problem="Overdue" />
      </Variant>
    </Entry>

    <Entry
      name="DeadlineCell"
      from="@graffiti/ui/tables/DeadlineCell"
      purpose="When something ends and how long is left. The last 30 days are marked, and so is a date that’s past."
    >
      <DeadlineStates />
    </Entry>

    <Entry
      name="ProgressCell"
      from="@graffiti/ui/tables/ProgressCell"
      purpose="How many of a few things are done, like who has signed."
      props={[["verb", "what was done, for screen readers"]]}
    >
      <Variant label="Under way">
        <ProgressCell done={1} total={3} verb="signed" />
      </Variant>
      <Variant label="All done">
        <ProgressCell done={3} total={3} verb="signed" />
      </Variant>
    </Entry>

    <Entry
      name="ChangeCell"
      from="@graffiti/ui/tables/ChangeCell"
      purpose="How much a cost went up or down. Up is red, so don’t use it where up is good."
    >
      <Variant label="Down">
        <ChangeCell percent={-4} />
      </Variant>
      <Variant label="Up">
        <ChangeCell percent={12} />
      </Variant>
      <Variant label="The same">
        <ChangeCell percent={0} />
      </Variant>
    </Entry>

    <Entry
      name="FileCell"
      from="@graffiti/ui/tables/FileCell"
      purpose="A file by its name, with what’s wrong with it when something is."
    >
      <Variant label="Usual">
        <FileCell name="Housekeeping 2027.pdf" />
      </Variant>
      <Variant label="With a problem">
        <FileCell name="Insurance.pdf" problem="Expired Dec 1" />
      </Variant>
    </Entry>

    <Entry
      name="RowActions"
      from="@graffiti/ui/tables/RowActions"
      purpose="What can be done to a row: icons in one strip, then a ⋯ menu for the rest, in the table’s last column. The menu opens beside the column, never over another row’s icons, and leaves out what the strip already has. A phone keeps the main icon beside the menu, which takes the others."
      props={[
        [
          "actions",
          "the icons: the main one first, and the ones every row has last, so they line up",
        ],
        ["isMain", "on one action: the icon a phone keeps"],
        ["isYourTurn", "on one action: the row is waiting on the reader"],
        ["menu", "everything else, with what can’t be undone last and isDestructive"],
      ]}
      insteadOf="loose ActionIcons at the end of a row"
    >
      <Variant label="Waiting on you">
        <RowActions
          name="Lift contract"
          actions={[
            { label: "Sign", icon: PenNibIcon, isMain: true, isYourTurn: true },
            ...EXTRA_ACTIONS,
          ]}
          menu={MENU_ACTIONS}
        />
      </Variant>
      <Variant label="Usual">
        <RowActions
          name="Pool renewal"
          actions={[{ label: "Edit", icon: PencilSimpleIcon, isMain: true }, ...EXTRA_ACTIONS]}
          menu={MENU_ACTIONS}
        />
      </Variant>
      <Variant label="Can’t be used">
        <RowActions
          name="Pump repair"
          actions={[
            { label: "Expired", icon: HourglassSimpleLowIcon, isMain: true, isDisabled: true },
            ...EXTRA_ACTIONS,
          ]}
          menu={MENU_ACTIONS}
        />
      </Variant>
      <Variant label="One action">
        <RowActions
          name="Fire insurance"
          actions={[{ label: "Download", icon: DownloadSimpleIcon, isMain: true }]}
        />
      </Variant>
      <Variant label="Menu only">
        <RowActions name="Repainting" actions={[]} menu={MENU_ACTIONS} />
      </Variant>
    </Entry>

    <Entry
      name="NoValue"
      from="@graffiti/ui/tables/NoValue"
      purpose="Why a cell has nothing in it."
      insteadOf="a blank cell or a dash"
    >
      <Variant label="In words">
        <NoValue>Not priced</NoValue>
      </Variant>
    </Entry>
  </Stack>
);

const EXTRA_ACTIONS: ReadonlyArray<RowIconAction> = [
  { label: "Duplicate", icon: CopyIcon },
  { label: "Download", icon: DownloadSimpleIcon },
];

const MENU_ACTIONS: ReadonlyArray<RowMenuAction> = [
  { label: "Rename", icon: TextboxIcon },
  { label: "Delete", icon: TrashIcon, isDestructive: true },
];

const DeadlineStates = () => {
  const now = useNow();

  if (now === null) {
    return null;
  }

  return (
    <>
      <Variant label="Far off">
        <DeadlineCell date={new Date(now + 190 * DAY_MS)} />
      </Variant>
      <Variant label="Close">
        <DeadlineCell date={new Date(now + 5 * DAY_MS)} />
      </Variant>
      <Variant label="Past">
        <DeadlineCell date={new Date(now - 3 * DAY_MS)} />
      </Variant>
    </>
  );
};
