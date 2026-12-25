import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import type { FateContext } from "../../server/fate/context";
import { readRecord, viewerMutation } from "../../server/fate/define";
import type { FateSelection } from "../../server/fate/define";
import { addMapPin, removeMapPin, updateMapPin } from "./change-pins.server";
import { estateMapDataView } from "./fate.server";
import { findMap } from "./find-map.server";
import { importMap } from "./import-map.server";
import { ZImportMapInputSchema, ZMapPinInputSchema, ZRemoveMapPinInputSchema } from "./schema";

export const mapMutations = {
  "estateMap.import": viewerMutation({
    type: "EstateMap",
    input: ZImportMapInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await importMap(viewer.id, input.file);

      return await readMap(ctx, selection);
    },
  }),

  "estateMap.addPin": viewerMutation({
    type: "EstateMap",
    input: ZMapPinInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await addMapPin(viewer.id, input);

      return await readMap(ctx, selection);
    },
  }),

  "estateMap.updatePin": viewerMutation({
    type: "EstateMap",
    input: ZMapPinInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await updateMapPin(viewer.id, input);

      return await readMap(ctx, selection);
    },
  }),

  "estateMap.removePin": viewerMutation({
    type: "EstateMap",
    input: ZRemoveMapPinInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await removeMapPin(viewer.id, input.id);

      return await readMap(ctx, selection);
    },
  }),
};

/** The whole map as it is now, so the browser also gets what others changed. */
const readMap = async (ctx: FateContext, selection: FateSelection) => {
  const membership = await ctx.getMembership();
  const map = membership && (await findMap(membership.teamId));

  if (!map) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Map not found",
    });
  }

  return await readRecord(ctx, estateMapDataView, map, selection);
};
