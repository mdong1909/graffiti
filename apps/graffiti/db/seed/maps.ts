import exampleEstate from "@graffiti/shared/estate-map/example-estate.json";
import type { Marker } from "@graffiti/shared/estate-map/map-file.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";

import { findEquipmentForMap } from "../../src/tools/equipment/find-equipment-for-map.server";
import { addMapPin } from "../../src/tools/map/change-pins.server";
import { importMap } from "../../src/tools/map/import-map.server";

/** The made-up Kestrel Gardens, imported the way an admin would. */
export const seedMap = async (adminId: number) => {
  await importMap(adminId, JSON.stringify(exampleEstate));
};

/** Some of the seeded equipment, where it is. */
export const seedMapEquipment = async (adminId: number, estateId: number) => {
  const equipment = await findEquipmentForMap(estateId);

  for (const { name, ...spot } of SPOTS) {
    const item = equipment.find((each) => each.name === name && !each.isPast);

    if (!item) {
      throw new Error(`There's no ${name} to put on the map`);
    }

    await addMapPin(adminId, {
      ...spot,
      id: generateDatabaseId("map_pin"),
      kind: "equipment",
      equipmentId: item.id,
    });
  }
};

const SPOTS: ReadonlyArray<Pick<Marker, "floorId" | "at" | "placeId"> & { name: string }> = [
  { name: "Lift 1", floorId: "ground", at: [344, 192], placeId: "tower-1" },
  { name: "Lounge chairs", floorId: "ground", at: [235, 292], placeId: "main-pool" },
];
