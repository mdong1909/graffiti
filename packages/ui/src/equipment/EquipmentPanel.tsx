import {
  describeEquipment,
  getCurrentUnit,
  getOnlyItem,
  listFiles,
  listItems,
} from "@graffiti/shared/equipment/equipment.ts";
import type { EquipmentFile, FoundEquipment } from "@graffiti/shared/equipment/equipment.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import { Anchor, Button, Group, Stack } from "@mantine/core";
import {
  ArchiveIcon,
  ArrowsClockwiseIcon,
  FilePdfIcon,
  LinkBreakIcon,
  LinkIcon,
  PencilSimpleIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import type { Action } from "../actions.ts";
import { ActionsButton } from "../ActionsButton.tsx";
import { AppLink } from "../AppLink.tsx";
import { Badge } from "../Badge.tsx";
import { EmptyNote } from "../EmptyNote.tsx";
import { FactGrid } from "../FactGrid.tsx";
import type { LabeledFact } from "../FactGrid.tsx";
import { ListRow } from "../ListRow.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { Mark } from "../Mark.tsx";
import { Notice } from "../Notice.tsx";
import { RowList } from "../RowList.tsx";
import { Section } from "../Section.tsx";
import { ShowMoreRow } from "../ShowMoreRow.tsx";
import { SidePanel, SidePanelContent } from "../SidePanel.tsx";

/** What else is known about a tile or an item, for an app that keeps issues about them, or a map they're on. */
export type EquipmentExtras = {
  /** Beside its name. */
  badge?: (found: FoundEquipment) => ReactNode;
  /** Before its own facts. */
  facts?: (found: FoundEquipment) => ReadonlyArray<LabeledFact>;
  /** Buttons before its own. */
  actions?: (found: FoundEquipment) => ReactNode;
  /** Sections before its items and files. */
  first?: (found: FoundEquipment) => ReactNode;
  /** Sections after everything else. */
  last?: (found: FoundEquipment) => ReactNode;
};

/** What can be started from a panel. */
export type PanelTask = "edit" | "addItems" | "replace" | "linkFile" | "retire";

type EquipmentPanelProps = {
  found: FoundEquipment;
  extras?: EquipmentExtras | undefined;
  /** Where a file opens. */
  getFileHref: (fileId: string) => string;
  /** Where a vendor opens. */
  getVendorHref?: ((vendorId: string) => string) | undefined;
  /** Without them there's nothing to change. */
  changes?:
    | {
        onStart: (task: PanelTask) => void;
        onReturn: () => void;
        onUnlink: (file: EquipmentFile) => void;
      }
    | undefined;
  /** Why the last change made here didn't work. */
  error: string | null;
  isReturning: boolean;
  isBehindDialog: boolean;
  /** Opens a tile or one of its items. */
  onOpen: (id: string) => void;
  onPrevious?: (() => void) | undefined;
  onNext?: (() => void) | undefined;
  onClose: () => void;
};

/** A tile or one of its items: what it is, the ones there are and its files. */
export const EquipmentPanel = ({
  found,
  extras,
  getFileHref,
  getVendorHref,
  changes,
  error,
  isReturning,
  isBehindDialog,
  onOpen,
  onPrevious,
  onNext,
  onClose,
}: EquipmentPanelProps) => {
  const { equipment, item } = found;
  const about = item ?? getOnlyItem(equipment);
  const place = item?.location || equipment.location;
  const files = listFiles(found);
  const earlier = about?.units.filter(({ replacedOn }) => replacedOn !== null) ?? [];
  const { retiredOn } = item ?? equipment;
  // An item is out of use with its tile, and only the tile can be put back then.
  const isInUse = equipment.retiredOn === null && retiredOn === null;

  const moreActions = extras?.actions?.(found);

  const listActions = (): ReadonlyArray<Action> => [
    ...(about
      ? [
          {
            label: "Replace",
            icon: ArrowsClockwiseIcon,
            group: "other" as const,
            asks: true,
            onSelect: () => changes?.onStart("replace"),
          },
        ]
      : []),
    ...(item
      ? []
      : [
          {
            label: equipment.count === null ? "Add more" : "Tell them apart",
            icon: PlusIcon,
            group: "other" as const,
            asks: true,
            onSelect: () => changes?.onStart("addItems"),
          },
        ]),
    {
      label: "Retire",
      icon: ArchiveIcon,
      group: "other",
      asks: true,
      onSelect: () => changes?.onStart("retire"),
    },
  ];

  return (
    <SidePanel
      title={item?.name ?? equipment.name}
      description={
        item ? (
          <>
            <Anchor component="button" type="button" inherit onClick={() => onOpen(equipment.id)}>
              {equipment.name}
            </Anchor>
            {place !== "" && ` · ${place}`}
          </>
        ) : (
          describeEquipment(equipment)
        )
      }
      stepsThrough="item"
      isBehindDialog={isBehindDialog}
      onPrevious={isBehindDialog ? undefined : onPrevious}
      onNext={isBehindDialog ? undefined : onNext}
      onClose={onClose}
    >
      <SidePanelContent>
        <Stack gap="lg">
          {error !== null && <Notice tone="danger">{error}</Notice>}
          {retiredOn !== null && (
            <Notice
              tone="neutral"
              icon={ArchiveIcon}
              action={
                changes &&
                (item === null || equipment.retiredOn === null) && (
                  <LoadingButton
                    size="compact-sm"
                    variant="default"
                    loading={isReturning}
                    loadingLabel="Putting back…"
                    onClick={changes.onReturn}
                  >
                    Put back in use
                  </LoadingButton>
                )
              }
            >
              {`Retired on ${formatDay(retiredOn)}.`}
            </Notice>
          )}

          <FactGrid
            groups={[
              [
                ...(extras?.facts?.(found) ?? []),
                {
                  label: "Categories",
                  value: equipment.categories.length > 0 && (
                    <Group gap={6}>
                      {equipment.categories.map(({ id, name }) => (
                        <Badge key={id}>{name}</Badge>
                      ))}
                    </Group>
                  ),
                },
                {
                  label: "Vendor",
                  value:
                    equipment.vendorId !== null && getVendorHref ? (
                      <Anchor component={AppLink} href={getVendorHref(equipment.vendorId)} inherit>
                        {equipment.vendor}
                      </Anchor>
                    ) : (
                      equipment.vendor
                    ),
                },
                { label: "Model", value: equipment.model || null },
                {
                  label: "Serial number",
                  value: (about && getCurrentUnit(about)?.serialNumber) || null,
                },
                { label: "Notes", value: equipment.notes || null },
              ],
            ]}
          />

          {(moreActions || (changes && isInUse)) && (
            <Group gap="xs">
              {moreActions}
              {changes && isInUse && (
                <>
                  <Button
                    size="xs"
                    variant="default"
                    leftSection={<PencilSimpleIcon size={14} />}
                    onClick={() => changes.onStart("edit")}
                  >
                    Edit
                  </Button>
                  <ActionsButton size="sm" variant="default" actions={listActions} />
                </>
              )}
            </Group>
          )}

          {extras?.first?.(found)}

          {!item && listItems(equipment).length > 0 && (
            <Section title="Each one">
              <ItemRows key={equipment.id} found={found} extras={extras} onOpen={onOpen} />
            </Section>
          )}

          {(files.length > 0 || (changes && isInUse)) && (
            <Section
              title="Files"
              action={
                changes &&
                isInUse && (
                  <Button
                    size="compact-sm"
                    variant="default"
                    leftSection={<LinkIcon size={14} />}
                    onClick={() => changes.onStart("linkFile")}
                  >
                    Link a file
                  </Button>
                )
              }
            >
              {files.length === 0 ? (
                <EmptyNote icon={FilePdfIcon} bordered>
                  No files yet
                </EmptyNote>
              ) : (
                <RowList bordered>
                  {files.map((file) => (
                    <ListRow
                      key={file.id}
                      href={getFileHref(file.fileId)}
                      mark={<Mark color="orange" icon={FilePdfIcon} />}
                      title={file.name}
                      summary={describeFile(file, found)}
                      actions={
                        changes &&
                        (() => [
                          {
                            label: "Take off",
                            icon: LinkBreakIcon,
                            group: "other",
                            onSelect: () => changes.onUnlink(file),
                          },
                        ])
                      }
                    />
                  ))}
                </RowList>
              )}
            </Section>
          )}

          {earlier.length > 0 && (
            <Section title="Before this one">
              <RowList bordered>
                {earlier.map(({ id, serialNumber, replacedOn }) => (
                  <ListRow
                    key={id}
                    title={serialNumber || "No serial number"}
                    summary={replacedOn !== null && `Replaced ${formatDay(replacedOn)}`}
                  />
                ))}
              </RowList>
            </Section>
          )}

          {extras?.last?.(found)}
        </Stack>
      </SidePanelContent>
    </SidePanel>
  );
};

type ItemRowsProps = Pick<EquipmentPanelProps, "found" | "extras" | "onOpen">;

const ItemRows = ({ found: { equipment }, extras, onOpen }: ItemRowsProps) => {
  const items = listItems(equipment);
  const [showsAll, setShowsAll] = useState(items.length <= FIRST_ITEMS + 1);
  const shown = showsAll ? items : items.slice(0, FIRST_ITEMS);

  return (
    <RowList bordered>
      {shown.map((item) => (
        <ListRow
          key={item.id}
          title={item.name}
          summary={
            [item.location, getCurrentUnit(item)?.serialNumber].filter(Boolean).join(" · ") ||
            undefined
          }
          dim={item.retiredOn !== null}
          end={
            item.retiredOn === null ? extras?.badge?.({ equipment, item }) : <Badge>Retired</Badge>
          }
          onClick={() => onOpen(item.id)}
        />
      ))}
      {!showsAll && (
        <ShowMoreRow count={items.length - FIRST_ITEMS} onShow={() => setShowsAll(true)} />
      )}
    </RowList>
  );
};

const FIRST_ITEMS = 5;

/** Which of them a file is about, when that isn't what the panel is about. */
const describeFile = (file: EquipmentFile, { equipment, item: shown }: FoundEquipment) => {
  const item = equipment.items.find(({ id }) => id === file.itemId);
  const replacedOn = item?.units.find(({ id }) => id === file.unitId)?.replacedOn;

  if (shown && !item) {
    return `Covers all of ${equipment.name}`;
  }

  const words = [
    !shown && item && equipment.items.length > 1 && item.name,
    replacedOn && `About the one replaced ${formatDay(replacedOn)}`,
  ].filter(Boolean);

  return words.length > 0 ? words.join(" · ") : undefined;
};
