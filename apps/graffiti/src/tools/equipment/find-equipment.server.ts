import type { Equipment, EquipmentItem } from "@graffiti/shared/equipment/equipment.ts";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { groupBy } from "remeda";

import { db } from "../../../db/client";
import {
  categories,
  equipment,
  equipmentCategories,
  equipmentFiles,
  equipmentItems,
  equipmentUnits,
  files,
  vendors,
} from "../../../db/schema/index";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import type { Thing } from "../define-thing";
import { getDay } from "../files/file-status";
import { formatEquipmentPath } from "./paths";

/** A team's equipment from A to Z, retired ones too, with its files that aren't in the trash. */
export const findEquipment = async (
  estateId: number,
  ids?: ReadonlyArray<string>,
): Promise<Array<Equipment>> => {
  const isAsked = and(eq(equipment.estateId, estateId), ids && inArray(equipment.id, [...ids]));

  const [rows, items, units, links, inCategories, timeZone] = await Promise.all([
    db
      .select({
        tile: equipment,
        vendor: vendors.name,
      })
      .from(equipment)
      .leftJoin(vendors, eq(vendors.id, equipment.vendorId))
      .where(isAsked),
    db
      .select({
        item: equipmentItems,
      })
      .from(equipmentItems)
      .innerJoin(equipment, eq(equipment.id, equipmentItems.equipmentId))
      .where(isAsked),
    db
      .select({
        unit: equipmentUnits,
      })
      .from(equipmentUnits)
      .innerJoin(equipmentItems, eq(equipmentItems.id, equipmentUnits.itemId))
      .innerJoin(equipment, eq(equipment.id, equipmentItems.equipmentId))
      .where(isAsked)
      // The one there now has no day, which Postgres puts first.
      .orderBy(desc(equipmentUnits.replacedOn), desc(equipmentUnits.createdAt)),
    db
      .select({
        link: equipmentFiles,
        name: files.name,
      })
      .from(equipmentFiles)
      .innerJoin(files, eq(files.id, equipmentFiles.fileId))
      .innerJoin(equipment, eq(equipment.id, equipmentFiles.equipmentId))
      .where(and(isAsked, isNull(files.deletedAt)))
      .orderBy(asc(files.name), asc(equipmentFiles.id)),
    db
      .select({
        equipmentId: equipmentCategories.equipmentId,
        id: categories.id,
        name: categories.name,
      })
      .from(equipmentCategories)
      .innerJoin(categories, eq(categories.id, equipmentCategories.categoryId))
      .innerJoin(equipment, eq(equipment.id, equipmentCategories.equipmentId))
      .where(isAsked)
      .orderBy(asc(categories.name)),
    getEstateTimeZone(estateId),
  ]);

  const unitsOf = groupBy(units, ({ unit }) => unit.itemId);
  const itemsOf = groupBy(items, ({ item }) => item.equipmentId);
  const linksOf = groupBy(links, ({ link }) => link.equipmentId);
  const categoriesOf = groupBy(inCategories, ({ equipmentId }) => equipmentId);
  const toDay = (at: Date | null) => at && getDay(at, timeZone);

  return rows
    .map(({ tile, vendor }) => ({
      id: tile.id,
      name: tile.name,
      icon: tile.icon,
      location: tile.location,
      categories: (categoriesOf[tile.id] ?? []).map(({ id, name }) => ({ id, name })),
      vendor,
      vendorId: tile.vendorId,
      model: tile.model,
      notes: tile.notes,
      count: tile.count,
      retiredOn: toDay(tile.retiredAt),
      items: (itemsOf[tile.id] ?? [])
        .map(({ item }): EquipmentItem => ({
          id: item.id,
          name: item.name,
          location: item.location,
          retiredOn: toDay(item.retiredAt),
          units: (unitsOf[item.id] ?? []).map(
            ({ unit: { id, serialNumber, installedOn, replacedOn } }) => ({
              id,
              serialNumber,
              installedOn,
              replacedOn,
            }),
          ),
        }))
        .sort(compareNames),
      files: (linksOf[tile.id] ?? []).map(({ link, name }) => ({
        id: link.id,
        fileId: link.fileId,
        name,
        itemId: link.itemId,
        unitId: link.unitId,
      })),
    }))
    .sort(compareNames);
};

/** Every event about equipment opens its tile. */
export const findEquipmentThings = async (estateId: number, ids: ReadonlyArray<string>) => {
  if (ids.length === 0) {
    return new Map<string, Thing>();
  }

  const rows = await db
    .select({
      id: equipment.id,
      retiredAt: equipment.retiredAt,
    })
    .from(equipment)
    .where(and(eq(equipment.estateId, estateId), inArray(equipment.id, [...ids])));

  return new Map(
    rows.map(({ id, retiredAt }): [string, Thing] => [
      id,
      {
        href: formatEquipmentPath(id),
        state: retiredAt && { label: "Retired", tone: "neutral" },
      },
    ]),
  );
};

/** The team's files there are to link, by name. */
export const findLinkableFiles = async (estateId: number) =>
  await db
    .select({
      id: files.id,
      name: files.name,
    })
    .from(files)
    .where(and(eq(files.estateId, estateId), isNull(files.deletedAt)))
    .orderBy(asc(files.name), asc(files.id));

type Named = Pick<Equipment, "id" | "name">;

/** From A to Z, with "Lift 2" before "Lift 10". */
const compareNames = (one: Named, other: Named) =>
  names.compare(one.name, other.name) || names.compare(one.id, other.id);

const names = new Intl.Collator("en", { numeric: true });
