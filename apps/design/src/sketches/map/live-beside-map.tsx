import { Text } from "@mantine/core";

import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";
import { CameraMap } from "./parts/camera-map";
import { LivePicture } from "./parts/camera-picture";
import { findCamera } from "./parts/cameras";
import { KESTREL_WITH_EQUIPMENT } from "./parts/kestrel-gardens";

export const sketch: SketchInfo = {
  title: "Beside the map",
  summary:
    "Press a camera on the map and its live picture plays beside it, or in a sheet on a phone. Where the camera is and which way it looks stay in view.",
  tradeOff: "One camera at a time, so watching several means pressing each.",
  alternativesFor: "Live video",
  status: "proposed",
  order: 5,
};

export const Sketch = () =>
  KESTREL_WITH_EQUIPMENT && (
    <PageColumn title="Map" description={KESTREL_WITH_EQUIPMENT.name} size={1140}>
      <CameraMap
        estate={KESTREL_WITH_EQUIPMENT}
        openOn="camera-pool"
        renderCamera={(id) => <LiveCamera id={id} />}
      />
    </PageColumn>
  );

const LiveCamera = ({ id }: { id: string }) => {
  const camera = findCamera(id);

  return (
    camera && (
      <>
        <LivePicture camera={camera} />
        <Text size="xs" c="dimmed">
          Who watches each camera is recorded.
        </Text>
      </>
    )
  );
};
