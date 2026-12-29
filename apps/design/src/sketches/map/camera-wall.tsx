import { SegmentedControl, SimpleGrid, Stack, Text, UnstyledButton } from "@mantine/core";
import { useState } from "react";

import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";
import { CameraMap } from "./parts/camera-map";
import { LivePicture } from "./parts/camera-picture";
import { CAMERAS, findCamera } from "./parts/cameras";
import { KESTREL_WITH_EQUIPMENT } from "./parts/kestrel-gardens";

export const sketch: SketchInfo = {
  title: "A wall of cameras",
  summary:
    "Map has a second view, Cameras, with every live picture at once. Pressing one shows where it is on the map, with its picture beside it.",
  tradeOff:
    "Every picture on the wall is a stream the estate has to send, so it uses the most of its connection, and it shows the most of what residents are doing.",
  alternativesFor: "Live video",
  status: "proposed",
  order: 6,
};

export const Sketch = () => {
  const [view, setView] = useState("cameras");
  const [openOn, setOpenOn] = useState<string | null>(null);

  const onOpen = (id: string) => {
    setOpenOn(id);
    setView("map");
  };

  return (
    KESTREL_WITH_EQUIPMENT && (
      <PageColumn title="Map" description={KESTREL_WITH_EQUIPMENT.name} size={1140}>
        <SegmentedControl
          aria-label="View"
          w="fit-content"
          value={view}
          onChange={setView}
          data={[
            { value: "map", label: "Map" },
            { value: "cameras", label: "Cameras" },
          ]}
        />
        {view === "map" ? (
          <CameraMap
            estate={KESTREL_WITH_EQUIPMENT}
            openOn={openOn}
            renderCamera={(id) => {
              const camera = findCamera(id);

              return camera && <LivePicture camera={camera} />;
            }}
          />
        ) : (
          <SimpleGrid cols={{ base: 1, xs: 2, md: 3 }}>
            {CAMERAS.map((camera) => (
              <UnstyledButton key={camera.id} onClick={() => onOpen(camera.id)}>
                <Stack gap={6}>
                  <LivePicture camera={camera} />
                  <Text size="sm">{camera.name}</Text>
                </Stack>
              </UnstyledButton>
            ))}
          </SimpleGrid>
        )}
      </PageColumn>
    )
  );
};
