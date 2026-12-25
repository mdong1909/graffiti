import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { Section } from "@graffiti/ui/Section";
import {
  ActionIcon,
  Button,
  Group,
  SegmentedControl,
  Stack,
  TextInput,
  VisuallyHidden,
} from "@mantine/core";
import { MagnifyingGlassIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ComponentType } from "react";

import { IssueDesk, useIssueDesk } from "../../issues/parts/issue-desk";
import { useIssues } from "../../issues/parts/use-issues";
import { EquipmentPanel } from "./equipment-panel";
import { EquipmentRows } from "./equipment-rows";
import { EQUIPMENT, listEvents, YEAR_END } from "./estate-equipment";
import type { TimelineEvent } from "./estate-equipment";
import { EventRows } from "./event-rows";
import { TimelineMonths } from "./timeline-months";
import type { TimelineProps } from "./timeline-months";

type View = "timeline" | "equipment";

type MaintenancePageProps = {
  /** Which of the two views comes first, or one page with what's due over the equipment. */
  opensOn?: View | "both";
  timeline?: ComponentType<TimelineProps>;
  /** The item open at first. */
  startsAt?: string;
  /** The issue open at first. */
  startsAtIssue?: number;
};

export const MaintenancePage = ({
  opensOn = "timeline",
  timeline: Timeline = TimelineMonths,
  startsAt,
  startsAtIssue,
}: MaintenancePageProps) => {
  const desk = useIssues();
  const panels = useIssueDesk(startsAtIssue);
  const [view, setView] = useState<View>(opensOn === "both" ? "equipment" : opensOn);
  const [words, setWords] = useState("");
  const [openId, setOpenId] = useState<string | null>(startsAt ?? null);

  const events = listEvents(desk.issues);
  const isBoth = opensOn === "both";
  const due = events.filter(({ state }) => state === "overdue" || state === "open");

  const index = EQUIPMENT.findIndex(({ id }) => id === openId);
  const open = EQUIPMENT[index];
  const previous = EQUIPMENT[index - 1];
  const next = EQUIPMENT[index + 1];
  // An issue opens over the item it's about, and closing it goes back there.
  const showsIssue = panels.openNumber !== null || panels.adding !== null;

  const onOpenEvent = ({ issue, equipmentIds }: TimelineEvent) => {
    if (issue !== null) {
      panels.onOpenChange(issue);

      return;
    }

    setOpenId(equipmentIds[0] ?? null);
  };

  const equipment = (
    <Stack gap="sm">
      <TextInput
        type="search"
        aria-label="Find equipment"
        placeholder="Name, place or vendor"
        leftSection={<MagnifyingGlassIcon size={16} />}
        value={words}
        onChange={(event) => setWords(event.currentTarget.value)}
      />
      <EquipmentRows words={words} events={events} issues={desk.issues} onOpen={setOpenId} />
    </Stack>
  );

  return (
    <>
      <TilesPage>
        <Stack gap="lg">
          <Group gap="xs">
            <VisuallyHidden component="h1">Maintenance</VisuallyHidden>
            {!isBoth && (
              <SegmentedControl<View>
                size="xs"
                aria-label="What to show"
                data={opensOn === "equipment" ? VIEWS.toReversed() : VIEWS}
                value={view}
                onChange={setView}
              />
            )}
            <AddEquipmentButton />
          </Group>

          {isBoth && (
            <>
              {due.length > 0 && (
                <Section title="Due now">
                  <EventRows events={due} onOpen={onOpenEvent} />
                </Section>
              )}
              <Section title="Equipment">{equipment}</Section>
            </>
          )}

          {!isBoth &&
            (view === "timeline" ? (
              <Timeline events={events.filter(({ on }) => on <= YEAR_END)} onOpen={onOpenEvent} />
            ) : (
              equipment
            ))}
        </Stack>
      </TilesPage>

      <IssueDesk desk={desk} shown={[]} {...panels} />

      {open && !showsIssue && (
        <EquipmentPanel
          key={open.id}
          equipment={open}
          desk={desk}
          onOpenIssue={panels.onOpenChange}
          onNewIssue={() => panels.onAddingChange([open])}
          onPrevious={previous && (() => setOpenId(previous.id))}
          onNext={next && (() => setOpenId(next.id))}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
};

const VIEWS: Array<{ value: View; label: string }> = [
  { value: "timeline", label: "Timeline" },
  { value: "equipment", label: "Equipment" },
];

/** On a phone it is an icon, as Upload is in Files. Its form isn't sketched. */
const AddEquipmentButton = () => (
  <>
    <Button visibleFrom="xs" size="compact-sm" ml="auto" leftSection={<PlusIcon size={14} />}>
      Add equipment
    </Button>
    <ActionIcon
      hiddenFrom="xs"
      size="lg"
      ml="auto"
      variant="filled"
      color="var(--mantine-primary-color-filled)"
      aria-label="Add equipment"
    >
      <PlusIcon size={18} />
    </ActionIcon>
  </>
);
