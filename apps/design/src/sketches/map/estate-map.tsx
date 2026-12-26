import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";
import { KESTREL_GARDENS } from "./parts/kestrel-gardens";
import { SketchedMap } from "./parts/sketched-map";

export const sketch: SketchInfo = {
  title: "Estate map",
  summary:
    "The estate’s plan, with its basement on a floor of its own. Press a stack, a tower or a place like the pool to see its details beside the map, or in a sheet on a phone. Add puts a note or a camera on it: press the spot, then say what it is. Drag the plan to move it, and zoom or turn it with its buttons, a pinch or a twist.",
  tradeOff: "Someone has to trace the estate once before there is a map.",
  status: "mirror",
  order: 1,
};

export const Sketch = () =>
  KESTREL_GARDENS && (
    <PageColumn title="Map" description={KESTREL_GARDENS.name} size={1140}>
      <SketchedMap estate={KESTREL_GARDENS} />
    </PageColumn>
  );
