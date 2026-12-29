import type { Picked } from "@graffiti/shared/estate-map/estate.ts";
import type { Estate } from "@graffiti/shared/estate-map/map-file.ts";
import { EstateMap } from "@graffiti/ui/estate-map/EstateMap";
import { useState } from "react";
import type { ReactNode } from "react";

import { MAP_EQUIPMENT } from "./map-equipment";

type CameraMapProps = {
  estate: Estate;
  openOn?: string | null;
  /** What to show of a camera that's picked. */
  renderCamera: (cameraId: string) => ReactNode;
};

/** The app's map, with more about its cameras. */
export const CameraMap = ({ estate, openOn, renderCamera }: CameraMapProps) => {
  const [markers, setMarkers] = useState(estate.markers);

  const renderDetails = (picked: Picked) =>
    picked.kind === "marker" && picked.marker.kind === "camera" ? renderCamera(picked.id) : null;

  return (
    <EstateMap
      estate={{ ...estate, markers }}
      equipment={MAP_EQUIPMENT}
      openOn={openOn}
      renderDetails={renderDetails}
      onSave={async (marker) => {
        setMarkers([...markers.filter(({ id }) => id !== marker.id), marker]);
      }}
      onRemove={async (id) => {
        setMarkers(markers.filter((marker) => marker.id !== id));
      }}
    />
  );
};
