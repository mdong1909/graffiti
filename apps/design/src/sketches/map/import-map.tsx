import { FileDropZone } from "@graffiti/ui/FileDropZone";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Group, List, SegmentedControl, Stack, Text } from "@mantine/core";
import { useState } from "react";

import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";
import { EstateMap } from "./parts/estate-map";
import { KESTREL_GARDENS } from "./parts/kestrel-gardens";
import { describeMarker } from "./parts/map-equipment";
import { parseMapFile } from "./parts/map-file";
import type { Estate } from "./parts/map-file";
import { MapPlan } from "./parts/map-plan";
import { EstateSummary } from "./parts/place-details";

import classes from "./parts/estate-map.module.css";

export const sketch: SketchInfo = {
  title: "Import the map",
  summary:
    "A step of setting up the estate, for its first admin. Drop in the map file, check the drawing and the counts, then use it. A file with mistakes says what each one is, and changes nothing.",
  tradeOff:
    "The file is made outside the app, by tracing the estate’s drawings. Importing a second file over the first isn’t drawn here: it has to keep the pins and issues of places that are still there.",
  status: "draft",
  order: 2,
};

export const Sketch = () => {
  const [estate, setEstate] = useState<Estate | null>(null);
  const [problems, setProblems] = useState<ReadonlyArray<string>>([]);
  const [isUsed, setIsUsed] = useState(false);

  const onFiles = async ([file]: Array<File>) => {
    if (!file) {
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setProblems(["This file is over 5 MB, which is more than a map needs"]);
      return;
    }

    const result = parseMapFile(await file.text());

    setEstate(result.estate);
    setProblems(result.problems ?? []);
  };

  if (estate && isUsed) {
    return (
      <PageColumn title="Map" description={estate.name} size={1240}>
        <EstateMap estate={estate} records={{}} />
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
      description="You do this once. Notes, equipment and cameras go on the map afterwards."
    >
      <FileDropZone
        accept="application/json"
        multiple={false}
        onFiles={(files) => void onFiles(files)}
        action="Choose a file"
        overLabel={() => "Drop to check the map"}
        refusedLabel="A map file ends in .json."
      >
        Drop your map file here
      </FileDropZone>

      {problems.length > 0 && (
        <Notice tone="danger" title="This file can’t be used yet">
          <List size="sm" listStyleType="disc">
            {problems.slice(0, MAX_SHOWN_PROBLEMS).map((problem) => (
              <List.Item key={problem}>{problem}</List.Item>
            ))}
          </List>
          {problems.length > MAX_SHOWN_PROBLEMS && (
            <Text size="sm">and {problems.length - MAX_SHOWN_PROBLEMS} more</Text>
          )}
        </Notice>
      )}

      <Button
        variant="default"
        w="fit-content"
        onClick={() => {
          setProblems([]);
          setEstate(KESTREL_GARDENS);
        }}
      >
        Try the example estate
      </Button>
    </PageColumn>
  );
};

type MapPreviewProps = {
  estate: Estate;
};

const MapPreview = ({ estate }: MapPreviewProps) => {
  const [floorId, setFloorId] = useState(estate.floors[0]?.id);
  const floor = estate.floors.find(({ id }) => id === floorId);
  const markers = estate.markers.map(describeMarker);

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
      <EstateSummary estate={estate} markers={markers} />
    </div>
  );
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_SHOWN_PROBLEMS = 6;
