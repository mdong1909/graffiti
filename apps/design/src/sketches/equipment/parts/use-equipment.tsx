import {
  EQUIPMENT_ORDERS,
  getCurrentUnit,
  sortEquipment,
} from "@graffiti/shared/equipment/equipment.ts";
import type {
  Equipment,
  EquipmentItem,
  EquipmentOrder,
} from "@graffiti/shared/equipment/equipment.ts";
import type { ItemInput } from "@graffiti/shared/equipment/inputs.ts";
import type { EquipmentBrowser } from "@graffiti/ui/equipment/EquipmentBrowser";
import { SortMenu } from "@graffiti/ui/SortMenu";
import { useState } from "react";
import type { ComponentProps } from "react";

import { ESTATE_CATEGORIES } from "../../files/parts/estate-categories";
import { TODAY } from "../../files/parts/filed-contracts";
import { EQUIPMENT, LINKABLE_FILES, pickCategories } from "./estate-equipment";

type BrowserProps = ComponentProps<typeof EquipmentBrowser>;

/** The app's equipment page with made-up equipment, which keeps changes until the page reloads. */
export const useEquipment = (
  startsAt: string | null = null,
): Omit<BrowserProps, "extras" | "actions"> & Required<Pick<BrowserProps, "actions">> => {
  const [equipment, setEquipment] = useState(EQUIPMENT);
  const [order, setOrder] = useState<EquipmentOrder>("name");
  const [openId, setOpenId] = useState(startsAt);

  const change = (id: string, update: (tile: Equipment) => Equipment) =>
    setEquipment(equipment.map((tile) => (tile.id === id ? update(tile) : tile)));

  const changeItem = (id: string, itemId: string, update: (item: EquipmentItem) => EquipmentItem) =>
    change(id, (tile) => ({
      ...tile,
      items: tile.items.map((item) => (item.id === itemId ? update(item) : item)),
    }));

  return {
    equipment: sortEquipment(equipment, order),
    files: LINKABLE_FILES,
    vendors: [...new Set(equipment.flatMap(({ vendor }) => vendor ?? []))].sort(),
    categories: ESTATE_CATEGORIES,
    sort: <SortMenu value={order} options={EQUIPMENT_ORDERS} onChange={setOrder} align="start" />,
    today: TODAY,
    openId,
    onOpenChange: setOpenId,
    getFileHref: () => "/tools/files",
    getVendorHref: () => "/tools/vendors/page",
    actions: {
      create: async ({ items, categoryIds, ...details }) => {
        const id = crypto.randomUUID();

        setEquipment(
          [
            ...equipment,
            {
              ...details,
              id,
              categories: pickCategories(categoryIds),
              vendorId: details.vendor,
              retiredOn: null,
              files: [],
              items: items.map(toItem),
            },
          ].toSorted((one, other) => one.name.localeCompare(other.name)),
        );
        setOpenId(id);
      },
      update: async ({ id, count, serialNumber, categoryIds, ...details }) =>
        change(id, (tile) => ({
          ...tile,
          ...details,
          categories: pickCategories(categoryIds),
          vendorId: details.vendor,
          count: count ?? tile.count,
          items:
            serialNumber === undefined
              ? tile.items
              : tile.items.map((item) => withSerialNumber(item, serialNumber)),
        })),
      addItems: async ({ id, items }) =>
        change(id, (tile) => ({
          ...tile,
          count: null,
          items: [...tile.items, ...items.map(toItem)],
        })),
      updateItem: async ({ id, itemId, name, location, serialNumber }) =>
        changeItem(id, itemId, (item) => ({
          ...withSerialNumber(item, serialNumber),
          name,
          location,
        })),
      replaceUnit: async ({ id, itemId, serialNumber, replacedOn }) =>
        changeItem(id, itemId, (item) => ({
          ...item,
          units: [
            { ...makeUnit(serialNumber), installedOn: replacedOn },
            ...item.units.map((unit) => ({ ...unit, replacedOn: unit.replacedOn ?? replacedOn })),
          ],
        })),
      setRetired: async ({ id, itemId, isRetired }) => {
        const retiredOn = isRetired ? TODAY : null;

        if (itemId === null) {
          change(id, (tile) => ({ ...tile, retiredOn }));
        } else {
          changeItem(id, itemId, (item) => ({ ...item, retiredOn }));
        }
      },
      linkFile: async ({ id, itemId, isOnlyThisUnit, fileId }) =>
        change(id, (tile) => {
          const item = tile.items.find((each) => each.id === itemId);

          return {
            ...tile,
            files: [
              ...tile.files,
              {
                id: crypto.randomUUID(),
                fileId,
                name: fileId,
                itemId,
                unitId: (isOnlyThisUnit && item && getCurrentUnit(item)?.id) || null,
              },
            ],
          };
        }),
      unlinkFile: async ({ id, linkId }) =>
        change(id, (tile) => ({
          ...tile,
          files: tile.files.filter((file) => file.id !== linkId),
        })),
    },
  };
};

const makeUnit = (serialNumber: string) => ({
  id: crypto.randomUUID(),
  serialNumber,
  installedOn: null,
  replacedOn: null,
});

const toItem = ({ name, location, serialNumber }: ItemInput): EquipmentItem => ({
  id: crypto.randomUUID(),
  name,
  location,
  retiredOn: null,
  units: [makeUnit(serialNumber)],
});

const withSerialNumber = (item: EquipmentItem, serialNumber: string): EquipmentItem => ({
  ...item,
  units: item.units.map((unit) => (unit.replacedOn === null ? { ...unit, serialNumber } : unit)),
});
