import type { Equipment as EquipmentDetails } from "@graffiti/shared/equipment/equipment.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import type { FateContext } from "../../server/fate/context";
import { fateType } from "../../server/fate/define";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import { findCategories } from "../files/categories.server";
import { getDay } from "../files/file-status";
import { findMappedEquipment } from "../map/find-map.server";
import { findVendorChoices } from "../vendors/find-or-create-vendor.server";
import { findEquipment, findLinkableFiles } from "./find-equipment.server";

/** Days are `YYYY-MM-DD`, in the estate's time zone. */
export const equipmentDataView = dataView<EquipmentDetails>("Equipment")({
  id: true,
  name: true,
  icon: true,
  location: true,
  categories: true,
  vendor: true,
  vendorId: true,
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
  today: string;
  equipment: Array<EquipmentDetails>;
  /** Every file there is to link. */
  linkableFiles: Awaited<ReturnType<typeof findLinkableFiles>>;
  /** The ids of the items and tiles that are on the map. */
  mapped: Array<string>;
  /** The vendors there are to pick from. */
  vendorNames: Array<string>;
  /** The estate's own list, to pick from. */
  categories: Array<{ id: string; name: string; aliases: Array<string> }>;
};

export const equipmentPageDataView = dataView<EquipmentPageRecord>("EquipmentPage")({
  id: true,
  today: true,
  equipment: list(equipmentDataView),
  linkableFiles: true,
  mapped: true,
  vendorNames: true,
  categories: true,
});

export type EquipmentPage = Entity<
  typeof equipmentPageDataView,
  "EquipmentPage",
  { equipment: Array<Equipment> }
>;

export const findEquipmentRecords = async (ctx: FateContext, ids: ReadonlyArray<string>) => {
  const membership = await ctx.getMembership();

  return membership ? await findEquipment(membership.estateId, ids) : [];
};

export const equipmentType = fateType<EquipmentDetails>({
  view: equipmentDataView,
  byIds: async ({ ctx, ids }) => await findEquipmentRecords(ctx, ids),
});

export const equipmentPageType = fateType<EquipmentPageRecord>({
  view: equipmentPageDataView,
  byIds: async ({ ctx, ids }) => {
    const membership = await ctx.getMembership();

    if (!membership || !ids.includes(String(membership.estateId))) {
      return [];
    }

    const { estateId } = membership;
    const [equipment, linkableFiles, mapped, vendorChoices, categories, timeZone] =
      await Promise.all([
        findEquipment(estateId),
        findLinkableFiles(estateId),
        findMappedEquipment(estateId),
        findVendorChoices(estateId),
        findCategories(estateId),
        getEstateTimeZone(estateId),
      ]);

    return [
      {
        id: String(estateId),
        today: getDay(new Date(), timeZone),
        equipment,
        linkableFiles,
        mapped,
        vendorNames: vendorChoices.map(({ name }) => name),
        categories: categories.map(({ id, name, aliases }) => ({ id, name, aliases })),
      },
    ];
  },
  root: {
    name: "equipment",
    id: async (ctx) => {
      const membership = await ctx.getMembership();

      return membership ? String(membership.estateId) : null;
    },
  },
});

export default [equipmentType, equipmentPageType];
