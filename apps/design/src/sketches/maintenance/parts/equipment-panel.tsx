import { ActivityLog, ActivityLogLine } from "@graffiti/ui/ActivityLog";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { SidePanel, SidePanelContent } from "@graffiti/ui/SidePanel";
import { Button, Stack } from "@mantine/core";
import {
  ArrowsLeftRightIcon,
  CheckCircleIcon,
  FilePdfIcon,
  PlusIcon,
  XCircleIcon,
} from "@phosphor-icons/react";

import { formatShortDay } from "../../../estate/days";
import { TODAY } from "../../files/parts/filed-contracts";
import { IssueRows } from "../../issues/parts/issue-rows";
import type { Issues } from "../../issues/parts/use-issues";
import { listProblems } from "./equipment-rows";
import { EQUIPMENT_FILES, listEvents, listHistory, listNext } from "./estate-equipment";
import type { Equipment, TimelineEvent } from "./estate-equipment";
import { EventRows } from "./event-rows";

type EquipmentPanelProps = {
  equipment: Equipment;
  desk: Issues;
  onOpenIssue: (number: number) => void;
  onNewIssue: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
};

const HISTORY_LOOKS = {
  done: { icon: CheckCircleIcon, color: "positive" },
  missed: { icon: XCircleIcon, color: "red" },
  replaced: { icon: ArrowsLeftRightIcon, color: "blue" },
} as const;

const FILE_KINDS = {
  contract: "Contract",
  warranty: "Warranty",
  certificate: "Certificate",
  manual: "Manual",
} as const;

/** One item: what's next for it, its open issues, its history and its files. */
export const EquipmentPanel = ({
  equipment,
  desk,
  onOpenIssue,
  onNewIssue,
  onPrevious,
  onNext,
  onClose,
}: EquipmentPanelProps) => {
  const { id, name, location, vendor, model, serial, notes } = equipment;
  const next = listNext(listEvents(desk.issues), id);
  const problems = listProblems(desk.issues, id);
  const history = listHistory(equipment, desk.issues);
  const files = EQUIPMENT_FILES.filter(({ equipmentIds }) => equipmentIds.includes(id));

  const lastDone = history.find(({ kind }) => kind === "done");
  const warranty = files.find(({ kind }) => kind === "warranty");

  const onOpenEvent = ({ issue }: TimelineEvent) => {
    if (issue !== null) {
      onOpenIssue(issue);
    }
  };

  return (
    <SidePanel
      title={name}
      description={location}
      stepsThrough="item"
      onPrevious={onPrevious}
      onNext={onNext}
      onClose={onClose}
    >
      <SidePanelContent>
        <Stack gap="lg">
          <FactGrid
            groups={[
              [
                {
                  label: "Last done",
                  value: lastDone && `${formatShortDay(lastDone.on, TODAY)} · ${lastDone.text}`,
                },
                {
                  label: "Warranty",
                  value: warranty && `Until ${formatShortDay(warranty.endsOn, TODAY)}`,
                },
              ],
            ]}
          />

          <Section title="Next">
            <Stack gap="xs">
              {next.some(({ issue }) => issue !== null) && (
                <EventRows
                  about="day"
                  events={next.filter(({ issue }) => issue !== null)}
                  onOpen={onOpenEvent}
                />
              )}
              {next.some(({ issue }) => issue === null) && (
                <EventRows about="day" events={next.filter(({ issue }) => issue === null)} />
              )}
            </Stack>
          </Section>

          <Section
            title="Open issues"
            action={
              <Button
                size="compact-sm"
                variant="default"
                leftSection={<PlusIcon size={14} />}
                onClick={onNewIssue}
              >
                New issue
              </Button>
            }
          >
            {problems.length > 0 ? (
              <IssueRows issues={problems} onOpen={onOpenIssue} />
            ) : (
              <EmptyNote icon={CheckCircleIcon} color="positive" bordered>
                No open issues
              </EmptyNote>
            )}
          </Section>

          <Section title="History">
            <ActivityLog>
              {history.map(({ on, kind, text }) => (
                <ActivityLogLine
                  key={`${on} ${text}`}
                  {...HISTORY_LOOKS[kind]}
                  time={formatShortDay(on, TODAY)}
                >
                  {text}
                </ActivityLogLine>
              ))}
            </ActivityLog>
          </Section>

          {files.length > 0 && (
            <Section title="Files">
              <RowList bordered>
                {files.map((file) => (
                  <ListRow
                    key={file.name}
                    mark={<Mark color="orange" icon={FilePdfIcon} />}
                    title={file.name}
                    summary={FILE_KINDS[file.kind]}
                    time={
                      file.endsOn === "" ? undefined : `Ends ${formatShortDay(file.endsOn, TODAY)}`
                    }
                  />
                ))}
              </RowList>
            </Section>
          )}

          <Section title="Details">
            <FactGrid
              groups={[
                [
                  { label: "Vendor", value: vendor || null },
                  { label: "Model", value: model || null },
                  { label: "Serial number", value: serial || null },
                  { label: "Notes", value: notes || null },
                ],
              ]}
            />
          </Section>
        </Stack>
      </SidePanelContent>
    </SidePanel>
  );
};
