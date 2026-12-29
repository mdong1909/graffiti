import { Section } from "@graffiti/ui/Section";
import { useState } from "react";

import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";
import { CameraMap } from "./parts/camera-map";
import { MOMENTS, NEEDS_A_LOOK } from "./parts/cameras";
import type { Moment } from "./parts/cameras";
import { KESTREL_WITH_EQUIPMENT } from "./parts/kestrel-gardens";
import { MomentDetails, MomentRows } from "./parts/moments";

export const sketch: SketchInfo = {
  title: "On the map",
  summary:
    "What needs a look is listed over the map. Pressing one opens its camera there, with the saved clip, what the AI saw and what to do about it. Each camera also lists what it noticed today.",
  tradeOff:
    "The list pushes the map down on a busy day, and highlights are only found by opening their camera.",
  alternativesFor: "What cameras notice",
  status: "proposed",
  order: 8,
};

export const Sketch = () => {
  const [opened, setOpened] = useState<Moment | null>(null);

  return (
    KESTREL_WITH_EQUIPMENT && (
      <PageColumn title="Map" description={KESTREL_WITH_EQUIPMENT.name} size={1140}>
        <Section title="Needs a look" count={NEEDS_A_LOOK.length}>
          <MomentRows moments={NEEDS_A_LOOK} onOpen={setOpened} />
        </Section>
        <CameraMap
          // The map reads what it opens on once.
          key={opened?.id}
          estate={KESTREL_WITH_EQUIPMENT}
          openOn={opened?.cameraId ?? null}
          renderCamera={(id) => (
            <>
              {opened?.cameraId === id && <MomentDetails moment={opened} />}
              <Section title="Noticed today">
                <MomentRows
                  moments={MOMENTS.filter(({ cameraId }) => cameraId === id)}
                  onOpen={setOpened}
                />
              </Section>
            </>
          )}
        />
      </PageColumn>
    )
  );
};
