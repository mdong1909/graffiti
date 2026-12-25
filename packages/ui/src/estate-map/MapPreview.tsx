import { describeMarker, MARKER_KIND_ORDER } from "@graffiti/shared/estate-map/estate.ts";
import type { Estate } from "@graffiti/shared/estate-map/map-file.ts";
import { SegmentedControl, Stack } from "@mantine/core";
import { useState } from "react";

import { MapPlan } from "./MapPlan.tsx";
import { EstateSummary } from "./PlaceDetails.tsx";

import classes from "./estate-map.module.css";

type MapPreviewProps = {
  estate: Estate;
};

/** A map to look over before it's used, with what it has. */
export const MapPreview = ({ estate }: MapPreviewProps) => {
  const [floorId, setFloorId] = useState(estate.floors[0]?.id);
  const floor = estate.floors.find(({ id }) => id === floorId);
  const markers = estate.markers.map((marker) => describeMarker(marker));
  const kinds = MARKER_KIND_ORDER.filter((kind) => markers.some((marker) => marker.kind === kind));

  return (
    <div className={classes.body}>
      <Stack gap="sm" miw={0}>
        {estate.floors.length > 1 && (
          <SegmentedControl
            aria-label="Floor"
            value={floorId}
            onChange={setFloorId}
            data={estate.floors.map(({ id, name }) => ({ value: id, label: name }))}
            w="fit-content"
          />
        )}
        <div className={classes.map}>
          {floor && (
            <MapPlan
              estate={estate}
              floor={floor}
              markers={markers}
              pickedId={null}
              onPick={() => {}}
            />
          )}
        </div>
      </Stack>
      <EstateSummary estate={estate} kinds={kinds} markers={markers} />
    </div>
  );
};
