import type {
  AddItemsInput,
  CreateEquipmentInput,
  ItemInput,
  ReplaceUnitInput,
  SetRetiredInput,
  UpdateEquipmentInput,
  UpdateItemInput,
} from "@graffiti/shared/equipment/inputs.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { and, eq, inArray, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  categories,
  equipment,
  equipmentCategories,
  equipmentItems,
  equipmentUnits,
} from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import { getDay } from "../files/file-status";
import { findOrCreateVendor } from "../vendors/find-or-create-vendor.server";
import { getItem, lockEquipment, refuse } from "./lock-equipment.server";
import { requireEquipmentTeam } from "./require-equipment-team.server";

export const createEquipment = async (
  userId: number,
  { vendor, items, categoryIds, ...details }: CreateEquipmentInput,
) => {
  const estateId = await requireEquipmentTeam(userId);
  const id = generateDatabaseId("equipment");

  await db.transaction(async (tx) => {
    await tx.insert(equipment).values({
      ...details,
      id,
      estateId,
      vendorId: vendor === null ? null : await findOrCreateVendor(tx, estateId, vendor),
      createdById: userId,
    });

    await setCategories(tx, { estateId, id, categoryIds });
    await insertItems(tx, id, items);
    await recordEvent(tx, {
      kind: "equipment.added",
      estateId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title: details.name,
      },
    });
  });

  return id;
};

export const updateEquipment = async (
  userId: number,
  { id, vendor, count, serialNumber, categoryIds, ...details }: UpdateEquipmentInput,
) => {
  const estateId = await requireEquipmentTeam(userId);

  await db.transaction(async (tx) => {
    // Before the tile is locked, as a merge of two vendors does.
    const vendorId = vendor === null ? null : await findOrCreateVendor(tx, estateId, vendor);
    const { tile, items } = await lockEquipment(tx, estateId, id);

    if (count !== undefined && tile.count === null) {
      throw refuse("Its items say how many there are now. Close this and look again.");
    }

    if (serialNumber !== undefined) {
      if (items.length !== 1) {
        throw refuse("Each one has its own serial number now. Close this and look again.");
      }

      await setSerialNumber(tx, items[0].id, serialNumber);
    }

    await tx
      .update(equipment)
      .set({
        ...details,
        count,
        vendorId,
      })
      .where(eq(equipment.id, id));
    await setCategories(tx, { estateId, id, categoryIds });
  });
};

/** Adds more of the same. A tile that was only a number lists its items from then on. */
export const addItems = async (userId: number, { id, items: added }: AddItemsInput) => {
  const estateId = await requireEquipmentTeam(userId);

  await db.transaction(async (tx) => {
    const { tile, items } = await lockEquipment(tx, estateId, id);

    if (tile.retiredAt) {
      throw refuse("It’s retired. Put it back in use first.");
    }

    if (tile.count !== null) {
      await tx
        .update(equipment)
        .set({
          count: null,
        })
        .where(eq(equipment.id, id));
    }

    // Nobody has seen the one item a single thing has, so it starts with what its tile says.
    if (items.length === 1) {
      await tx
        .update(equipmentItems)
        .set({
          name: tile.name,
          location: tile.location,
        })
        .where(eq(equipmentItems.id, items[0].id));
    }

    await insertItems(tx, id, added);
    await recordEvent(tx, {
      kind: "equipment.itemsAdded",
      estateId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title: tile.name,
        count: added.length,
      },
    });
  });
};

export const updateItem = async (
  userId: number,
  { id, itemId, name, location, serialNumber }: UpdateItemInput,
) => {
  const estateId = await requireEquipmentTeam(userId);

  await db.transaction(async (tx) => {
    const item = getItem(await lockEquipment(tx, estateId, id), itemId);

    await tx
      .update(equipmentItems)
      .set({
        name,
        location,
      })
      .where(eq(equipmentItems.id, item.id));
    await setSerialNumber(tx, item.id, serialNumber);
  });
};

/** Puts another one in an item's place. The old one keeps its serial number and files. */
export const replaceUnit = async (
  userId: number,
  { id, itemId, serialNumber, replacedOn }: ReplaceUnitInput,
) => {
  const estateId = await requireEquipmentTeam(userId);
  const today = getDay(new Date(), await getEstateTimeZone(estateId));

  if (replacedOn > today) {
    throw refuse("Pick the day it was replaced, not one still to come.");
  }

  await db.transaction(async (tx) => {
    const locked = await lockEquipment(tx, estateId, id);
    const item = getItem(locked, itemId);

    if (locked.tile.retiredAt || item.retiredAt) {
      throw refuse("It’s retired. Put it back in use first.");
    }

    const [current] = await tx
      .select()
      .from(equipmentUnits)
      .where(and(eq(equipmentUnits.itemId, item.id), isNull(equipmentUnits.replacedOn)));

    if (current?.installedOn && replacedOn < current.installedOn) {
      throw refuse("The one there now was put in after that day.");
    }

    if (current) {
      await tx
        .update(equipmentUnits)
        .set({
          replacedOn,
        })
        .where(eq(equipmentUnits.id, current.id));
    }

    await tx.insert(equipmentUnits).values({
      itemId: item.id,
      serialNumber,
      installedOn: replacedOn,
    });
    await recordEvent(tx, {
      kind: "equipment.replaced",
      estateId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title: locked.items.length === 1 ? locked.tile.name : item.name,
        itemId: item.id,
      },
    });
  });
};

/** Retires a tile or one of its items, or puts it back in use. Doing it twice changes nothing. */
export const setRetired = async (userId: number, { id, itemId, isRetired }: SetRetiredInput) => {
  const estateId = await requireEquipmentTeam(userId);

  await db.transaction(async (tx) => {
    const locked = await lockEquipment(tx, estateId, id);
    const item = itemId === null ? null : getItem(locked, itemId);

    if (item && locked.items.length === 1) {
      throw refuse("There’s only one, so retire all of it.");
    }

    const target = item ?? locked.tile;

    if ((target.retiredAt !== null) === isRetired) {
      return;
    }

    const retired = {
      retiredAt: isRetired ? new Date() : null,
      retiredById: isRetired ? userId : null,
    };

    if (item) {
      await tx.update(equipmentItems).set(retired).where(eq(equipmentItems.id, item.id));
    } else {
      await tx.update(equipment).set(retired).where(eq(equipment.id, id));
    }

    await recordEvent(tx, {
      kind: isRetired ? "equipment.retired" : "equipment.returned",
      estateId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title: target.name,
        itemId,
      },
    });
  });
};

type SetCategoriesOptions = {
  estateId: number;
  id: string;
  categoryIds: ReadonlyArray<string>;
};

const setCategories = async (tx: Tx, { estateId, id, categoryIds }: SetCategoriesOptions) => {
  await tx.delete(equipmentCategories).where(eq(equipmentCategories.equipmentId, id));

  // Another estate's are left out, and so is one deleted while the form was open.
  const found = await tx
    .select({
      categoryId: categories.id,
    })
    .from(categories)
    .where(and(eq(categories.estateId, estateId), inArray(categories.id, [...categoryIds])))
    .for("key share");

  if (found.length > 0) {
    await tx.insert(equipmentCategories).values(
      found.map(({ categoryId }) => ({
        equipmentId: id,
        categoryId,
      })),
    );
  }
};

const insertItems = async (tx: Tx, equipmentId: string, added: ReadonlyArray<ItemInput>) => {
  if (added.length === 0) {
    return;
  }

  const items = added.map((item) => ({ ...item, id: generateDatabaseId("equipment_item") }));

  await tx.insert(equipmentItems).values(
    items.map(({ id, name, location }) => ({
      id,
      equipmentId,
      name,
      location,
    })),
  );
  await tx.insert(equipmentUnits).values(
    items.map(({ id, serialNumber }) => ({
      itemId: id,
      serialNumber,
    })),
  );
};

const setSerialNumber = async (tx: Tx, itemId: string, serialNumber: string) => {
  await tx
    .update(equipmentUnits)
    .set({
      serialNumber,
    })
    .where(and(eq(equipmentUnits.itemId, itemId), isNull(equipmentUnits.replacedOn)));
};
