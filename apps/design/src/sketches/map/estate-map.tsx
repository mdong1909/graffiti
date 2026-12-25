import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";
import { EstateMap } from "./parts/estate-map";
import { KESTREL_GARDENS, KESTREL_RECORDS } from "./parts/kestrel-gardens";

export const sketch: SketchInfo = {
  title: "Estate map",
  summary:
    "The estate’s plan, with its basement on a floor of its own. Press a stack, a tower or a place like the pool to see its details beside the map, or in a sheet on a phone. Add puts a note, equipment or a camera on it: press the spot, then say what it is. Equipment comes from Maintenance, and its pin is red while its servicing is overdue.",
  tradeOff:
    "Someone has to trace the estate once before there is a map. Equipment has to be in Maintenance before it can go on the map. What’s added here is gone on reload, as the design app has no database.",
  adds: ["MapPlan"],
  status: "draft",
  order: 1,
};

export const Sketch = () =>
  KESTREL_GARDENS && (
    <PageColumn title="Map" description={KESTREL_GARDENS.name} size={1240}>
      <EstateMap estate={KESTREL_GARDENS} records={KESTREL_RECORDS} />
    </PageColumn>
  );
