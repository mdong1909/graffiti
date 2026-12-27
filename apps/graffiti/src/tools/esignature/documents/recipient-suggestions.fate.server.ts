import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { requireViewer } from "../../../server/fate/context";
import { fateType } from "../../../server/fate/define";
import { argsRecordId, parseArgsRecordId } from "../../../server/fate/team/args-record-id";
import { getRecipientSuggestions } from "./get-recipient-suggestions.server";

const ZRecipientSuggestionsArgsSchema = z.object({
  estateId: z.number().int(),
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
          estateId: args.estateId,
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
