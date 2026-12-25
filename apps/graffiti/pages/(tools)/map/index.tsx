import { useRefetch, useView } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { MapPage } from "../../../src/tools/map/map-page";
import { EstateMapView, mapPageRequests, mapRequest } from "../../../src/tools/map/views";
import type { Props } from "./index.server";

export const prefetch = mapPageRequests.prefetch();

export default function EstateMapPage(page: Props) {
  return (
    <AppFatePage {...page} record="map">
      {(mode) => <MapContent mode={mode} />}
    </AppFatePage>
  );
}

const MapContent = ({ mode }: { mode: FatePageMode }) => {
  const { estateMap } = usePageRequest(mapRequest(), { mode });
  const refetch = useRefetch(mapRequest());
  const map = useView(EstateMapView, estateMap);

  return (
    <MapPage
      file={map?.file ?? null}
      onImported={async () => {
        await refetch();
      }}
    />
  );
};
