import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { asc, eq } from "drizzle-orm";

import {
  createEquipment,
  replaceUnit,
  setRetired,
} from "../../../src/tools/equipment/change-equipment.server";
import { linkFile } from "../../../src/tools/equipment/link-files.server";
import { addMapPin } from "../../../src/tools/map/change-pins.server";
import { db } from "../../client";
import { equipment, equipmentItems } from "../../schema/index";
import { assertFound } from "../utils";
import { findTagIds, uploadPhoto } from "./files";
import { dayFromToday } from "./history";
import type { Person } from "./people";

export const addMoreEquipment = async (estateId: number, admin: Person) => {
  await createEquipment(admin.id, {
    name: "Defibrillator",
    icon: "defibrillator",
    location: "Guard house",
    categoryIds: await findTagIds(estateId, ["Fire safety"]),
    vendor: "Steady Heart Example",
    model: "Restart 2",
    notes: "The pads expire every two years. The guards check the light each morning.",
    count: null,
    items: [{ name: "Defibrillator", location: "", serialNumber: "SH-0000-07" }],
  });
  await createEquipment(admin.id, {
    name: "Barbecue pits",
    icon: "barbecue",
    location: "BBQ pavilion",
    categoryIds: [],
    vendor: null,
    model: "",
    notes: "",
    count: 3,
    items: [],
  });
};

/** A treadmill is replaced, with a photo of only the new one. Another one, and all the barbecue pits, are retired. */
export const changeEquipment = async (admin: Person) => {
  const treadmills = await findEquipment("Treadmills");
  const [first, second] = treadmills.items;

  await replaceUnit(admin.id, {
    id: treadmills.id,
    itemId: first.id,
    serialNumber: "RW-0000-31",
    replacedOn: dayFromToday(-2),
  });
  await linkFile(admin.id, {
    id: treadmills.id,
    itemId: first.id,
    isOnlyThisUnit: true,
    fileId: await uploadPhoto(admin, "New treadmill", "treadmill"),
  });
  await setRetired(admin.id, { id: treadmills.id, itemId: second.id, isRetired: true });

  const { id } = await findEquipment("Barbecue pits");

  await setRetired(admin.id, { id, itemId: null, isRetired: true });
};

export const markMap = async (person: Person) => {
  const [defibrillator] = (await findEquipment("Defibrillator")).items;

  await addMapPin(person.id, {
    id: generateDatabaseId("map_pin"),
    kind: "equipment",
    equipmentId: defibrillator.id,
    floorId: "ground",
    at: [880, 280],
    placeId: "guard-house",
  });
  await addMapPin(person.id, {
    id: generateDatabaseId("map_pin"),
    kind: "camera",
    name: "Pump room door",
    floorId: "basement",
    at: [478, 182],
    placeId: "pump-room",
    facing: 90,
    note: "Records for 30 days.",
  });
  await addMapPin(person.id, {
    id: generateDatabaseId("map_pin"),
    kind: "note",
    note: "The net is torn. A new one is on its way.",
    floorId: "ground",
    at: [612, 640],
    placeId: "tennis-court",
  });
};

const findEquipment = async (name: string) => {
  const [tile] = await db.select().from(equipment).where(eq(equipment.name, name));

  return {
    id: assertFound(tile, name).id,
    items: await db
      .select()
      .from(equipmentItems)
      .where(eq(equipmentItems.equipmentId, tile.id))
      .orderBy(asc(equipmentItems.name)),
  };
};
