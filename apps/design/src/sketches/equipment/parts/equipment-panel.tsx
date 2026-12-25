import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { ShowMoreRow } from "@graffiti/ui/ShowMoreRow";
import { SidePanel, SidePanelContent } from "@graffiti/ui/SidePanel";
import { Anchor, Button, Stack } from "@mantine/core";
import { CheckCircleIcon, FilePdfIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { formatShortDay } from "../../../estate/days";
import { TODAY } from "../../files/parts/filed-contracts";
import type { Issue } from "../../issues/parts/estate-issues";
import { IssueRows } from "../../issues/parts/issue-rows";
import { OpenIssues } from "./equipment-tiles";
import { describeEquipment, getLastServiced, listFiles, splitIssues } from "./estate-equipment";
import type { Equipment, FoundEquipment } from "./estate-equipment";

type EquipmentPanelProps = {
  found: FoundEquipment;
  issues: ReadonlyArray<Issue>;
  /** Opens a tile or one of its items. */
  onOpen: (id: string) => void;
  onOpenIssue: (number: number) => void;
  onNewIssue: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
};

/** A tile or one of its items: what it is, its issues and its files. */
export const EquipmentPanel = ({
  found,
  issues,
  onOpen,
  onOpenIssue,
  onNewIssue,
  onPrevious,
  onNext,
  onClose,
}: EquipmentPanelProps) => {
  const { equipment, item } = found;
  const { open, past } = splitIssues(issues, found);
  const files = listFiles(found);
  const lastServiced = getLastServiced(issues, found);

  return (
    <SidePanel
      title={item?.name ?? equipment.name}
      description={
        item ? (
          <>
            <Anchor component="button" type="button" inherit onClick={() => onOpen(equipment.id)}>
              {equipment.name}
            </Anchor>
            {` · ${item.location}`}
          </>
        ) : (
          describeEquipment(equipment)
        )
      }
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
                  label: "Last serviced",
                  value: lastServiced !== "" && formatShortDay(lastServiced, TODAY),
                },
                { label: "Vendor", value: equipment.vendor ?? null },
                { label: "Model", value: equipment.model ?? null },
                { label: "Serial number", value: item?.serial ?? equipment.serial ?? null },
                { label: "Notes", value: equipment.notes ?? null },
              ],
            ]}
          />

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
            {open.length > 0 ? (
              <IssueRows issues={open} onOpen={onOpenIssue} />
            ) : (
              <EmptyNote icon={CheckCircleIcon} color="positive" bordered>
                No open issues
              </EmptyNote>
            )}
          </Section>

          {!item && equipment.items.length > 0 && (
            <Section title="Each one">
              <ItemRows equipment={equipment} issues={issues} onOpen={onOpen} />
            </Section>
          )}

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

          {past.length > 0 && (
            <Section title="Past issues">
              <IssueRows issues={past} onOpen={onOpenIssue} />
            </Section>
          )}
        </Stack>
      </SidePanelContent>
    </SidePanel>
  );
};

type ItemRowsProps = Pick<EquipmentPanelProps, "issues" | "onOpen"> & {
  equipment: Equipment;
};

/** Each item with its own open issues, apart from the ones about all of them. */
const ItemRows = ({ equipment, issues, onOpen }: ItemRowsProps) => {
  const [showsAll, setShowsAll] = useState(equipment.items.length <= FIRST_ITEMS + 1);
  const shown = showsAll ? equipment.items : equipment.items.slice(0, FIRST_ITEMS);

  return (
    <RowList bordered>
      {shown.map(({ id, name, location, serial }) => (
        <ListRow
          key={id}
          title={name}
          summary={[location, serial].filter(Boolean).join(" · ")}
          end={
            <OpenIssues
              issues={issues.filter(
                ({ status, equipmentIds }) => status !== "done" && equipmentIds.includes(id),
              )}
            />
          }
          onClick={() => onOpen(id)}
        />
      ))}
      {!showsAll && (
        <ShowMoreRow
          count={equipment.items.length - FIRST_ITEMS}
          onShow={() => setShowsAll(true)}
        />
      )}
    </RowList>
  );
};

const FIRST_ITEMS = 5;

const FILE_KINDS = {
  contract: "Contract",
  warranty: "Warranty",
  certificate: "Certificate",
  manual: "Manual",
} as const;
