import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import { z } from "zod";

import { updateProfile } from "../../user/update-profile";
import { readRecord, viewerMutation } from "../define";
import { viewerDataView } from "./types";

export const ZUpdateProfileInputSchema = z.object({
  name: ZNameSchema,
  signature: z.string(),
});

export const viewerMutations = {
  "viewer.updateProfile": viewerMutation({
    type: "Viewer",
    input: ZUpdateProfileInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { name, signature } = input;

      await updateProfile({
        userId: viewer.id,
        name,
        signature,
        requestMetadata: ctx.metadata,
      });

      return await readRecord(
        ctx,
        viewerDataView,
        {
          id: viewer.id,
          name,
          email: viewer.email,
          authMethods: [],
          teamsSession: "[]",
        },
        selection,
      );
    },
  }),
};
