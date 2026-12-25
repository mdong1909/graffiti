import type { Estate } from "@graffiti/shared/estate-map/map-file.ts";
import { MapLocked } from "@graffiti/ui/estate-map/MapLocked";
import { MapSection } from "@graffiti/ui/estate-map/MapSection";
import { useState } from "react";

import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";
import { SketchedMap } from "./parts/sketched-map";

export const sketch: SketchInfo = {
  title: "Before there’s a map",
  summary:
    "Map is locked until an admin adds the estate’s map in the estate settings, and says so when it’s opened. The settings’ Map section is under it here. Drop in the map file, check the drawing and the counts, then use it. A file with mistakes says what each one is, and changes nothing.",
  tradeOff:
    "The file is made outside the app, by tracing the estate’s drawings. Until then everyone sees a tool they can’t use.",
  status: "mirror",
  order: 2,
};

export const Sketch = () => {
  const [estate, setEstate] = useState<Estate | null>(null);

  return (
    <PageColumn title="Map" size={1240}>
      {estate ? (
        <SketchedMap estate={estate} />
      ) : (
        <MapLocked settingsHref="/tools/settings/team-settings#map" />
      )}
      <MapSection estate={estate} onImport={async (file) => setEstate(file)} />
    </PageColumn>
  );
};
