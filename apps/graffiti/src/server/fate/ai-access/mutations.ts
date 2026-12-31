import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { disconnectAiApp, setAiAccess } from "../../ai-access/set-ai-access";
import { readRecord, viewerMutation } from "../define";
import { estateAiAccessDataView, readEstateAiAccess } from "./types";

export const ZSetEstateAiAccessInputSchema = z.object({
  isOn: z.boolean(),
});

export const ZEndAiConnectionInputSchema = z.object({
  id: z.number().int().positive(),
});

export type EndedAiConnectionRecord = {
  id: string;
};

/** The connection that was ended. Not a stored record: never readable by id. */
export const endedAiConnectionDataView = dataView<EndedAiConnectionRecord>("EndedAiConnection")({
  id: true,
});

export type EndedAiConnection = Entity<typeof endedAiConnectionDataView, "EndedAiConnection">;

export const aiAccessMutations = {
  "estateAiAccess.set": viewerMutation({
    type: "EstateAiAccess",
    input: ZSetEstateAiAccessInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const estateId = await setAiAccess(viewer.id, input.isOn);

      return await readRecord(
        ctx,
        estateAiAccessDataView,
        await readEstateAiAccess(estateId),
        selection,
      );
    },
  }),

  "aiConnection.end": viewerMutation({
    type: "EndedAiConnection",
    input: ZEndAiConnectionInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await disconnectAiApp(viewer.id, input.id);

      return await readRecord(ctx, endedAiConnectionDataView, { id: String(input.id) }, selection);
    },
  }),
};
