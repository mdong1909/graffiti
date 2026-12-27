import type { Estate } from "@graffiti/shared/estate-map/map-file.ts";
import { EstateMap } from "@graffiti/ui/estate-map/EstateMap";
import { RecordTagPicker } from "@graffiti/ui/RecordTagPicker";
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
  const [choices, setChoices] = useState<Record<string, boolean | null>>({});
  const [markers, setMarkers] = useState(estate.markers);

  return (
    <EstateMap
      estate={{ ...estate, markers }}
      equipment={records ? MAP_EQUIPMENT_WITH_ISSUES : MAP_EQUIPMENT}
      renderDetails={(picked) =>
        records ? (
          <PickedRecords picked={picked} records={records} />
        ) : (
          <RecordTagPicker
            key={picked.id}
            choices={["Lifts", "Maintenance", "CCTV"].map((name) => ({
              id: name,
              name,
              source:
                name === "CCTV" && picked.kind === "marker" && picked.marker.kind === "camera"
                  ? "Map details"
                  : null,
              decision: choices[picked.id + ":" + name] ?? null,
            }))}
            onChange={(name, value) => setChoices({ ...choices, [picked.id + ":" + name]: value })}
          />
        )
      }
      onSave={async (marker) => {
        setMarkers([...markers.filter(({ id }) => id !== marker.id), marker]);
      }}
      onRemove={async (id) => {
        setMarkers(markers.filter((marker) => marker.id !== id));
      }}
    />
  );
};
