import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { view } from "react-fate";
import type { useFateClient } from "react-fate";

import type { Envelope } from "../../../server/fate/server";
import { EnvelopeItemListView, EnvelopeItemView } from "./views";

type FateClient = ReturnType<typeof useFateClient>;

const EnvelopeItemsView = view<Envelope>()({
  id: true,
  envelopeItems: EnvelopeItemListView,
});

/**
 * The items of an envelope as the signed-in viewer reads them in the team at `teamUrl`, for downloading. A
 * recipient reads theirs by token from `/api/sign/:token/items`.
 */
export const loadEnvelopeItems = async (fate: FateClient, teamUrl: string, envelopeId: string) => {
  const { envelope } = await fate.request(
    {
      envelope: {
        args: {
          teamUrl,
          id: envelopeId,
        },
        view: EnvelopeItemsView,
      },
    } as const,
    {
      mode: "network-only",
    },
  );

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope could not be found",
    });
  }

  const { data } = await fate.readView(EnvelopeItemsView, envelope);

  return await Promise.all(
    data.envelopeItems.items.map(
      async ({ node }) => (await fate.readView(EnvelopeItemView, node)).data,
    ),
  );
};
