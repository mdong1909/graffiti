import { listItems } from "@graffiti/shared/equipment/equipment.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { IconCount } from "@graffiti/ui/IconCount";
import { Section } from "@graffiti/ui/Section";
import { Button, Text } from "@mantine/core";
import { CheckCircleIcon, ListChecksIcon, PlusIcon } from "@phosphor-icons/react";

import { formatShortDay } from "../../estate/days";
import { TODAY } from "../files/parts/filed-contracts";
import type { Issue } from "../issues/parts/estate-issues";
import { IssueDesk, useIssueDesk } from "../issues/parts/issue-desk";
import { IssueRows } from "../issues/parts/issue-rows";
import { useIssues } from "../issues/parts/use-issues";
import type { SketchInfo } from "../sketch";
import { getLastServiced, hasOverdue, splitIssues } from "./parts/estate-equipment";
import { SketchedEquipment } from "./parts/sketched-equipment";
import { useEquipment } from "./parts/use-equipment";

export const sketch: SketchInfo = {
  title: "With issues",
  summary:
    "The same page once Issues is in the app. The number beside a name is its open issues, in red when one is overdue. Its panel says when it was last serviced, lists its open issues, and has its past issues as its history.",
  tradeOff:
    "What is due next isn’t here. That is in Issues, once its schedule opens one. Its history is only as complete as the issues about it.",
  status: "proposed",
  alternativesFor: "Issues",
  order: 20,
};

export const Sketch = () => {
  const desk = useIssues();
  const panels = useIssueDesk();
  const page = useEquipment("lift-2");
  // An issue opens over what it's about, and closing it goes back there.
  const showsIssue = panels.openNumber !== null || panels.adding !== null;

  return (
    <>
      <SketchedEquipment
        {...page}
        openId={showsIssue ? null : page.openId}
        extras={{
          badge: (found) => {
            const { item } = found;
            const { open } = splitIssues(desk.issues, found);

            // The ones about all of them are on the tile.
            return (
              <OpenIssues
                issues={
                  item ? open.filter(({ equipmentIds }) => equipmentIds.includes(item.id)) : open
                }
              />
            );
          },
          facts: (found) => {
            const day = getLastServiced(desk.issues, found);

            return [{ label: "Last serviced", value: day !== "" && formatShortDay(day, TODAY) }];
          },
          first: (found) => {
            const { open } = splitIssues(desk.issues, found);

            return (
              <Section
                title="Open issues"
                action={
                  <Button
                    size="compact-sm"
                    variant="default"
                    leftSection={<PlusIcon size={14} />}
                    onClick={() =>
                      panels.onAddingChange(
                        found.item
                          ? [found.item]
                          : [found.equipment, ...listItems(found.equipment)],
                      )
                    }
                  >
                    New issue
                  </Button>
                }
              >
                {open.length > 0 ? (
                  <IssueRows issues={open} onOpen={panels.onOpenChange} />
                ) : (
                  <EmptyNote icon={CheckCircleIcon} color="positive" bordered>
                    No open issues
                  </EmptyNote>
                )}
              </Section>
            );
          },
          last: (found) => {
            const { past } = splitIssues(desk.issues, found);

            return (
              past.length > 0 && (
                <Section title="Past issues">
                  <IssueRows issues={past} onOpen={panels.onOpenChange} />
                </Section>
              )
            );
          },
        }}
      />
      <IssueDesk desk={desk} shown={[]} {...panels} />
    </>
  );
};

/** How many issues are open, in red when one of them is overdue. Nothing without any. */
const OpenIssues = ({ issues }: { issues: ReadonlyArray<Issue> }) => {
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
