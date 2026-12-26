import { useHead } from "@void/react";
import { useView } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";
import type { PageClientProps } from "void/routes";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { NAVIGATED_PAGE } from "../../../src/shared/fate-page";
import { MapPage } from "../../../src/tools/map/map-page";
import { EstateMapView, mapPageRequests, mapRequest } from "../../../src/tools/map/views";
import type { Props } from "./index.server";

export const prefetch = mapPageRequests.prefetch();

export const clientProps: PageClientProps<"/map"> = () => NAVIGATED_PAGE;

export default function EstateMapPage(page: Props) {
  useHead({ title: "Map" });

  return (
    <AppFatePage {...page} record="map">
      {(mode) => <MapContent mode={mode} />}
    </AppFatePage>
  );
}

const MapContent = ({ mode }: { mode: FatePageMode }) => {
  const { estateMap } = usePageRequest(mapRequest(), { mode });
  const map = useView(EstateMapView, estateMap);

  return <MapPage file={map?.file ?? null} equipment={map?.equipment ?? []} />;
};
