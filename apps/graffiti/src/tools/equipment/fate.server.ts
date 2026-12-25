import type { Equipment as EquipmentDetails } from "@graffiti/shared/equipment/equipment.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import type { FateContext } from "../../server/fate/context";
import { fateType } from "../../server/fate/define";
import { findEquipment, findLinkableFiles } from "./find-equipment.server";

/** Days are `YYYY-MM-DD`, in the estate's time zone. */
export const equipmentDataView = dataView<EquipmentDetails>("Equipment")({
  id: true,
  name: true,
  icon: true,
  location: true,
  vendor: true,
  model: true,
  notes: true,
  count: true,
  retiredOn: true,
  items: true,
  files: true,
});

export type Equipment = Entity<typeof equipmentDataView, "Equipment">;

type EquipmentPageRecord = {
  /** The team's id. */
  id: string;
  equipment: Array<EquipmentDetails>;
  /** Every file there is to link. */
  linkableFiles: Awaited<ReturnType<typeof findLinkableFiles>>;
};

export const equipmentPageDataView = dataView<EquipmentPageRecord>("EquipmentPage")({
  id: true,
  equipment: list(equipmentDataView),
  linkableFiles: true,
});

export type EquipmentPage = Entity<
  typeof equipmentPageDataView,
  "EquipmentPage",
  { equipment: Array<Equipment> }
>;

export const findEquipmentRecords = async (ctx: FateContext, ids: ReadonlyArray<string>) => {
  const membership = await ctx.getMembership();

  return membership ? await findEquipment(membership.teamId, ids) : [];
};

export const equipmentType = fateType<EquipmentDetails>({
  view: equipmentDataView,
  byIds: async ({ ctx, ids }) => await findEquipmentRecords(ctx, ids),
});

export const equipmentPageType = fateType<EquipmentPageRecord>({
  view: equipmentPageDataView,
  byIds: async ({ ctx, ids }) => {
    const membership = await ctx.getMembership();

    if (!membership || !ids.includes(String(membership.teamId))) {
      return [];
    }

    const { teamId } = membership;
    const [equipment, linkableFiles] = await Promise.all([
      findEquipment(teamId),
      findLinkableFiles(teamId),
    ]);

    return [
      {
        id: String(teamId),
        equipment,
        linkableFiles,
      },
    ];
  },
  root: {
    name: "equipment",
    id: async (ctx) => {
      const membership = await ctx.getMembership();

      return membership ? String(membership.teamId) : null;
    },
  },
});

export default [equipmentType, equipmentPageType];
