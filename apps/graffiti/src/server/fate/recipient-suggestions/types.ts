import { getRecipientSuggestions } from "@graffiti/lib/server-only/recipient/get-recipient-suggestions";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { requireViewer } from "../context";
import { fateType } from "../define";
import { argsRecordId, parseArgsRecordId } from "../team/args-record-id";

const ZRecipientSuggestionsArgsSchema = z.object({
  teamId: z.number().int(),
  query: z.string().max(200).default(""),
});

/**
 * Who the viewer might send to in a team, for a search: recent recipients of the team's documents and the team's
 * members. `results` is JSON text of `{ name, email }` objects, which have no ids of their own.
 */
export type RecipientSuggestionsRecord = {
  id: string;
  results: string;
};

export const recipientSuggestionsDataView = dataView<RecipientSuggestionsRecord>(
  "RecipientSuggestions",
)({
  id: true,
  results: true,
});

export type RecipientSuggestions = Entity<
  typeof recipientSuggestionsDataView,
  "RecipientSuggestions"
>;

export const recipientSuggestionsType = fateType<RecipientSuggestionsRecord>({
  view: recipientSuggestionsDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const records = await Promise.all(
      ids.map(async (id) => {
        const args = parseArgsRecordId(ZRecipientSuggestionsArgsSchema, id);

        if (!args) {
          return null;
        }

        const results = await getRecipientSuggestions({
          userId: viewer.id,
          teamId: args.teamId,
          query: args.query,
        });

        return {
          id,
          results: JSON.stringify(results),
        };
      }),
    );

    return records.filter((record) => record !== null);
  },
  root: {
    name: "recipientSuggestions",
    id: (_ctx, args) => argsRecordId(ZRecipientSuggestionsArgsSchema, args),
  },
});

export default [recipientSuggestionsType];
