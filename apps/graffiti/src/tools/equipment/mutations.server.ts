import {
  ZAddItemsInputSchema,
  ZCreateEquipmentInputSchema,
  ZLinkFileInputSchema,
  ZReplaceUnitInputSchema,
  ZSetRetiredInputSchema,
  ZUnlinkFileInputSchema,
  ZUpdateEquipmentInputSchema,
  ZUpdateItemInputSchema,
} from "@graffiti/shared/equipment/inputs.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import type { FateContext } from "../../server/fate/context";
import { readRecord, viewerMutation } from "../../server/fate/define";
import type { FateSelection } from "../../server/fate/define";
import {
  addItems,
  createEquipment,
  replaceUnit,
  setRetired,
  updateEquipment,
  updateItem,
} from "./change-equipment.server";
import { equipmentDataView, findEquipmentRecords } from "./fate.server";
import { linkFile, unlinkFile } from "./link-files.server";

export const equipmentMutations = {
  "equipment.create": viewerMutation({
    type: "Equipment",
    input: ZCreateEquipmentInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      return await readEquipment(ctx, await createEquipment(viewer.id, input), selection);
    },
  }),

  "equipment.update": viewerMutation({
    type: "Equipment",
    input: ZUpdateEquipmentInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await updateEquipment(viewer.id, input);

      return await readEquipment(ctx, input.id, selection);
    },
  }),

  "equipment.addItems": viewerMutation({
    type: "Equipment",
    input: ZAddItemsInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await addItems(viewer.id, input);

      return await readEquipment(ctx, input.id, selection);
    },
  }),

  "equipment.updateItem": viewerMutation({
    type: "Equipment",
    input: ZUpdateItemInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await updateItem(viewer.id, input);

      return await readEquipment(ctx, input.id, selection);
    },
  }),

  "equipment.replaceUnit": viewerMutation({
    type: "Equipment",
    input: ZReplaceUnitInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await replaceUnit(viewer.id, input);

      return await readEquipment(ctx, input.id, selection);
    },
  }),

  "equipment.setRetired": viewerMutation({
    type: "Equipment",
    input: ZSetRetiredInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await setRetired(viewer.id, input);

      return await readEquipment(ctx, input.id, selection);
    },
  }),

  "equipment.linkFile": viewerMutation({
    type: "Equipment",
    input: ZLinkFileInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await linkFile(viewer.id, input);

      return await readEquipment(ctx, input.id, selection);
    },
  }),

  "equipment.unlinkFile": viewerMutation({
    type: "Equipment",
    input: ZUnlinkFileInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await unlinkFile(viewer.id, input);

      return await readEquipment(ctx, input.id, selection);
    },
  }),
};

const readEquipment = async (ctx: FateContext, id: string, selection: FateSelection) => {
  const [equipment] = await findEquipmentRecords(ctx, [id]);

  if (!equipment) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Equipment not found",
    });
  }

  return await readRecord(ctx, equipmentDataView, equipment, selection);
};
