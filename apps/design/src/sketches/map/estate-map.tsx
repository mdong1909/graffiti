import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";
import { KESTREL_WITH_EQUIPMENT } from "./parts/kestrel-gardens";
import { SketchedMap } from "./parts/sketched-map";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "The estate’s plan, with its basement on a floor of its own. Press a stack, a tower or a place like the pool to see its details beside the map, or in a sheet on a phone. Add puts a note, a camera or something from Equipment on it: press the spot, then say what it is. Equipment opens in its own tool, and each item is on the map once. Drag the plan to move it, and zoom or turn it with its buttons, a pinch or a twist.",
  tradeOff:
    "Someone has to trace the estate once before there is a map, and equipment has to be in the Equipment tool first.",
  alternativesFor: "Live video",
  status: "mirror",
  order: 1,
};

export const Sketch = () =>
  KESTREL_WITH_EQUIPMENT && (
    <PageColumn title="Map" description={KESTREL_WITH_EQUIPMENT.name} size={1140}>
      <SketchedMap estate={KESTREL_WITH_EQUIPMENT} />
    </PageColumn>
  );
