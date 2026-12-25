import type { Estate } from "@graffiti/shared/estate-map/map-file.ts";
import { MapFileDrop } from "@graffiti/ui/estate-map/MapFileDrop";
import { MapPreview } from "@graffiti/ui/estate-map/MapPreview";
import { Button, Group } from "@mantine/core";
import { useState } from "react";

import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";
import { KESTREL_GARDENS } from "./parts/kestrel-gardens";
import { SketchedMap } from "./parts/sketched-map";

export const sketch: SketchInfo = {
  title: "Import the map",
  summary:
    "A step of setting up the estate, for its first admin. Drop in the map file, check the drawing and the counts, then use it. A file with mistakes says what each one is, and changes nothing.",
  tradeOff:
    "The file is made outside the app, by tracing the estate’s drawings. The app has the same steps, and a Replace map button that keeps the notes and cameras.",
  status: "mirror",
  order: 2,
};

export const Sketch = () => {
  const [estate, setEstate] = useState<Estate | null>(null);
  const [isUsed, setIsUsed] = useState(false);

  if (estate && isUsed) {
    return (
      <PageColumn title="Map" description={estate.name} size={1240}>
        <SketchedMap estate={estate} />
      </PageColumn>
    );
  }

  if (estate) {
    return (
      <PageColumn title="Check the map" description={estate.name} size={1240}>
        <MapPreview estate={estate} />
        <Group gap="xs">
          <Button onClick={() => setIsUsed(true)}>Use this map</Button>
          <Button variant="default" onClick={() => setEstate(null)}>
            Choose another file
          </Button>
        </Group>
      </PageColumn>
    );
  }

  return (
    <PageColumn
      title="Import the estate’s map"
      description="You do this once. Notes and cameras go on the map afterwards."
    >
      <MapFileDrop onEstate={setEstate} />

      <Button variant="default" w="fit-content" onClick={() => setEstate(KESTREL_GARDENS)}>
        Try the example estate
      </Button>
    </PageColumn>
  );
};
