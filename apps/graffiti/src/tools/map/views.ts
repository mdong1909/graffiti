import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import type { EstateMap } from "../../server/fate/server";

export const EstateMapView = view<EstateMap>()({
  id: true,
  file: true,
  equipment: true,
});

export const mapRequest = () =>
  ({
    estateMap: {
      view: EstateMapView,
    },
  }) as const;

export const mapPageRequests = definePageRequests(() => ({
  map: mapRequest(),
}));
