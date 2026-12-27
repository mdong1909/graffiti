import type { CreateEquipmentInput } from "@graffiti/shared/equipment/inputs.ts";

import { createEquipment } from "../../src/tools/equipment/change-equipment.server";
import { linkFile } from "../../src/tools/equipment/link-files.server";
import { seedFile } from "./files";

/** Some made-up equipment for Kestrel Gardens, added the way an admin would, with a contract for its lifts. */
export const seedEquipment = async (adminId: number, estateId: number) => {
  for (const input of EQUIPMENT) {
    await createEquipment(adminId, { ...BLANK, ...input });
  }

  const lifts = await createEquipment(adminId, {
    ...BLANK,
    name: "Lifts",
    icon: "elevator",
    location: "Every block",
    vendor: "Up and Down Lifts Example",
    model: "Riser 5",
    items: ["A", "B", "C"].map((block, index) => ({
      name: `Lift ${index + 1}`,
      location: `Block ${block}`,
      serialNumber: `UD-0000-1${index + 1}`,
    })),
  });

  const { id: fileId } = await seedFile({
    estateId,
    name: "Lift maintenance contract",
    vendor: "Up and Down Lifts Example",
  });

  await linkFile(adminId, {
    id: lifts,
    itemId: null,
    isOnlyThisUnit: false,
    fileId,
  });
};

const BLANK = {
  location: "",
  vendor: null,
  model: "",
  notes: "",
  count: null,
  items: [],
};

const EQUIPMENT: ReadonlyArray<
  Pick<CreateEquipmentInput, "name" | "icon"> & Partial<CreateEquipmentInput>
> = [
  {
    name: "Fire extinguishers",
    icon: "extinguisher",
    location: "Every level",
    vendor: "Extinguish Example Engineering",
    items: ["A", "B", "C"].flatMap((block) =>
      Array.from({ length: 8 }, (_, index) => ({
        name: `Block ${block}, level ${index + 1}`,
        location: "By the lift",
        serialNumber: "",
      })),
    ),
  },
  {
    name: "Lounge chairs",
    icon: "chair",
    location: "Main pool",
    count: 12,
  },
  {
    name: "Pool filter",
    icon: "pool",
    location: "Pump room",
    model: "Clearly 40",
    items: [{ name: "Pool filter", location: "", serialNumber: "PF-0000-02" }],
  },
  {
    name: "Treadmills",
    icon: "treadmill",
    location: "Gym",
    vendor: "Runwell Example Fitness",
    items: [1, 2, 3].map((number) => ({
      name: `Treadmill ${number}`,
      location: "",
      serialNumber: `RW-0000-2${number}`,
    })),
  },
];
