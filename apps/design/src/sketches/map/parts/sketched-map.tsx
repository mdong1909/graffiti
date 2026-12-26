import type { Estate } from "@graffiti/shared/estate-map/map-file.ts";
import { EstateMap } from "@graffiti/ui/estate-map/EstateMap";
import { useState } from "react";

import type { EstateRecords } from "./kestrel-gardens";
import { MAP_EQUIPMENT, MAP_EQUIPMENT_WITH_ISSUES } from "./map-equipment";
import { PickedRecords } from "./picked-records";

type SketchedMapProps = {
  estate: Estate;
  /** Made-up issues and files at each place, which the app's map doesn't show yet. */
  records?: EstateRecords;
};

/** The app's map, which here keeps changes until the page reloads. */
export const SketchedMap = ({ estate, records }: SketchedMapProps) => {
  const [markers, setMarkers] = useState(estate.markers);

  return (
    <EstateMap
      estate={{ ...estate, markers }}
      equipment={records ? MAP_EQUIPMENT_WITH_ISSUES : MAP_EQUIPMENT}
      renderDetails={records && ((picked) => <PickedRecords picked={picked} records={records} />)}
      onSave={async (marker) => {
        setMarkers([...markers.filter(({ id }) => id !== marker.id), marker]);
      }}
      onRemove={async (id) => {
        setMarkers(markers.filter((marker) => marker.id !== id));
      }}
    />
  );
};
