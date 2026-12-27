import { findOnMap } from "@graffiti/shared/equipment/equipment.ts";
import { MapButton } from "@graffiti/ui/equipment/MapButton";

import equipmentPins from "../map/parts/equipment-pins.json";
import type { SketchInfo } from "../sketch";
import { SketchedEquipment } from "./parts/sketched-equipment";
import { useEquipment } from "./parts/use-equipment";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "A tile for each kind of thing, from A to Z, to narrow by the estate’s categories. Things there are several of share one tile that says how many, and open to a row for each one with its place, serial number and files. Things nobody tells apart, like the lounge chairs, are only a number. Something on the map links to its place there.",
  tradeOff: "Getting to Treadmill 2 takes a press more.",
  status: "mirror",
  alternativesFor: "Issues",
  order: 10,
};

export const Sketch = () => (
  <SketchedEquipment
    {...useEquipment()}
    extras={{
      actions: (found) => {
        const place = findOnMap(found, MAPPED);

        return place && <MapButton href="/tools/map" isMapped={place.isMapped} />;
      },
    }}
  />
);

const MAPPED = equipmentPins.map(({ equipmentId }) => equipmentId);
