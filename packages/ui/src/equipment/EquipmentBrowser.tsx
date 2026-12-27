import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import {
  describeEquipment,
  filterByCategories,
  findEquipment,
  getOnlyItem,
  listItems,
} from "@graffiti/shared/equipment/equipment.ts";
import type { Equipment, EquipmentCategory } from "@graffiti/shared/equipment/equipment.ts";
import { Button, Group, Stack } from "@mantine/core";
import { ArchiveIcon, ArrowLeftIcon, PlusIcon, TagIcon, ToolboxIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { ConfirmModal } from "../ConfirmModal.tsx";
import { EmptyNote } from "../EmptyNote.tsx";
import { FilterButtons } from "../FilterButtons.tsx";
import { Mark } from "../Mark.tsx";
import { PageActionButton } from "../PageActionButton.tsx";
import { Tile } from "../Tile.tsx";
import { Tiles } from "../Tiles.tsx";
import { AddItemsForm } from "./AddItemsForm.tsx";
import type { EquipmentActions } from "./equipmentActions.ts";
import { EditItemDialog, LinkFileDialog, ReplaceDialog } from "./EquipmentDialogs.tsx";
import type { LinkableFile } from "./EquipmentDialogs.tsx";
import { EquipmentForm } from "./EquipmentForm.tsx";
import { getEquipmentIcon } from "./equipmentIcons.ts";
import { EquipmentPanel } from "./EquipmentPanel.tsx";
import type { EquipmentExtras, PanelTask } from "./EquipmentPanel.tsx";
import { ADD_EQUIPMENT } from "./shortcuts.ts";

type EquipmentBrowserProps = {
  /** From A to Z, retired ones too. */
  equipment: ReadonlyArray<Equipment>;
  /** The files there are to link. */
  files: ReadonlyArray<LinkableFile>;
  /** The names of the vendors there are to pick from. */
  vendors: ReadonlyArray<string>;
  /** The estate's own list. Without any there is nothing to narrow by. */
  categories: ReadonlyArray<EquipmentCategory>;
  /** The ones it shows the equipment of; empty for all. */
  pickedCategoryIds: ReadonlyArray<string>;
  onPickCategories: (ids: ReadonlyArray<string>) => void;
  /** Today in the estate, as `YYYY-MM-DD`. */
  today: string;
  /** The tile or item that's open. */
  openId: string | null;
  onOpenChange: (id: string | null) => void;
  /** Where a file opens. */
  getFileHref: (fileId: string) => string;
  /** Where a vendor opens. Left out, its name isn’t a link. */
  getVendorHref?: ((vendorId: string) => string) | undefined;
  /** Without them nothing can be changed. */
  actions?: EquipmentActions | undefined;
  extras?: EquipmentExtras | undefined;
};

/** Everything the estate looks after as tiles, with the panel one opens in and the forms that change it. */
export const EquipmentBrowser = ({
  equipment: everything,
  files,
  vendors,
  categories,
  pickedCategoryIds,
  onPickCategories,
  today,
  openId,
  onOpenChange,
  getFileHref,
  getVendorHref,
  actions,
  extras,
}: EquipmentBrowserProps) => {
  const [showsRetired, setShowsRetired] = useState(false);
  const [task, setTask] = useState<PanelTask | "add" | null>(null);

  const retired = everything.filter(({ retiredOn }) => retiredOn !== null);
  // Putting the last one back in use leaves the list of retired ones.
  const isRetiredList = showsRetired && retired.length > 0;
  const listed = isRetiredList ? retired : everything.filter(({ retiredOn }) => retiredOn === null);
  const shown = filterByCategories(listed, pickedCategoryIds);

  const open = findEquipment(everything, openId);
  const about = open && (open.item ?? getOnlyItem(open.equipment));
  // The arrows go through the tiles, or through one tile's items.
  const beside = open?.item ? listItems(open.equipment) : shown;
  const index = beside.findIndex(({ id }) => id === openId);
  const previous = index === -1 ? undefined : beside[index - 1];
  const next = index === -1 ? undefined : beside[index + 1];

  const change = usePendingAction(async (run: () => ReturnType<EquipmentActions["setRetired"]>) =>
    run(),
  );

  const openAnother = (id: string | null) => {
    change.clearError();
    setTask(null);
    onOpenChange(id);
  };

  const close = () => setTask(null);
  const target = open && {
    id: open.equipment.id,
    itemId: open.item?.id ?? null,
  };
  const name = open?.item?.name ?? open?.equipment.name ?? "";
  const fillsPanel = task === "addItems" || (task === "edit" && open?.item === null);

  return (
    <>
      <Stack gap="lg">
        <Group gap="xs">
          {categories.length > 0 && (
            <FilterButtons
              filters={[
                {
                  label: "Category",
                  icon: TagIcon,
                  options: categories.map(({ id, name }) => ({
                    value: id,
                    label: name,
                    count: filterByCategories(listed, [id]).length,
                  })),
                  value: pickedCategoryIds,
                  onChange: onPickCategories,
                  isMultiple: true,
                },
              ]}
            />
          )}
          {retired.length > 0 && (
            <Button
              variant="subtle"
              color="gray"
              leftSection={isRetiredList ? <ArrowLeftIcon size={16} /> : <ArchiveIcon size={16} />}
              onClick={() => setShowsRetired(!isRetiredList)}
            >
              {isRetiredList ? "In use" : "Retired"}
            </Button>
          )}
          {actions && (
            <PageActionButton
              shortcut={ADD_EQUIPMENT}
              icon={PlusIcon}
              label="Add"
              name="Add equipment"
              onClick={() => setTask("add")}
            />
          )}
        </Group>

        {shown.length > 0 ? (
          <Tiles>
            {shown.map((equipment) => (
              <Tile
                key={equipment.id}
                mark={<Mark color="green" icon={getEquipmentIcon(equipment.icon)} />}
                name={equipment.name}
                meta={describeEquipment(equipment)}
                metaLines={2}
                badge={extras?.badge?.({ equipment, item: null })}
                onClick={() => openAnother(equipment.id)}
              />
            ))}
          </Tiles>
        ) : (
          <EmptyNote icon={listed.length > 0 ? TagIcon : ToolboxIcon} bordered>
            {listed.length > 0 ? "No equipment in this category" : "No equipment yet"}
          </EmptyNote>
        )}
      </Stack>

      {open && !fillsPanel && task !== "add" && (
        <EquipmentPanel
          key={openId}
          found={open}
          extras={extras}
          getFileHref={getFileHref}
          getVendorHref={getVendorHref}
          changes={
            actions && {
              onStart: (started) => {
                change.clearError();
                setTask(started);
              },
              onReturn: () =>
                target &&
                change.run(async () => await actions.setRetired({ ...target, isRetired: false })),
              onUnlink: ({ id }) =>
                change.run(
                  async () => await actions.unlinkFile({ id: open.equipment.id, linkId: id }),
                ),
            }
          }
          error={change.error}
          isReturning={change.pending}
          isBehindDialog={task !== null}
          onOpen={openAnother}
          onPrevious={previous && (() => openAnother(previous.id))}
          onNext={next && (() => openAnother(next.id))}
          onClose={() => openAnother(null)}
        />
      )}

      {actions && (task === "add" || (task === "edit" && open && !open.item)) && (
        <EquipmentForm
          equipment={task === "edit" ? open?.equipment : undefined}
          vendors={vendors}
          categories={categories}
          actions={actions}
          onClose={close}
        />
      )}
      {actions && open && task === "addItems" && (
        <AddItemsForm equipment={open.equipment} onAdd={actions.addItems} onClose={close} />
      )}
      {actions && open?.item && task === "edit" && (
        <EditItemDialog
          equipmentId={open.equipment.id}
          item={open.item}
          onSave={actions.updateItem}
          onClose={close}
        />
      )}
      {actions && open && about && task === "replace" && (
        <ReplaceDialog
          equipmentId={open.equipment.id}
          item={about}
          title={`Replace ${name}`}
          today={today}
          onSave={actions.replaceUnit}
          onClose={close}
        />
      )}
      {actions && open && task === "linkFile" && (
        <LinkFileDialog found={open} files={files} onSave={actions.linkFile} onClose={close} />
      )}
      {actions && target && (
        <ConfirmModal
          opened={task === "retire"}
          icon={ArchiveIcon}
          title={`Retire ${name}?`}
          action="Retire"
          loadingLabel="Retiring…"
          onConfirm={async () => await actions.setRetired({ ...target, isRetired: true })}
          onClose={close}
        >
          It’s no longer counted. Its files and history stay, and you can put it back in use.
        </ConfirmModal>
      )}
    </>
  );
};
