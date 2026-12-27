import { and, eq, isNotNull } from "drizzle-orm";

import { db } from "../../../db/client";
import { equipment } from "../../../db/schema/index";

/** The team's equipment that a vendor looks after. */
export const findVendorEquipment = async (estateId: number) =>
  await db
    .select({
      vendorId: equipment.vendorId,
      id: equipment.id,
      name: equipment.name,
      retiredAt: equipment.retiredAt,
      createdAt: equipment.createdAt,
    })
    .from(equipment)
    .where(and(eq(equipment.estateId, estateId), isNotNull(equipment.vendorId)));
