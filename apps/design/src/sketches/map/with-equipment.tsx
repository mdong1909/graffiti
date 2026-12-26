import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";
import { KESTREL_RECORDS, KESTREL_WITH_EQUIPMENT } from "./parts/kestrel-gardens";
import { SketchedMap } from "./parts/sketched-map";

export const sketch: SketchInfo = {
  title: "With equipment and issues",
  summary:
    "The same map once Equipment and Issues are in the app. Its pins come from the Equipment tool, and one is red while an issue about it is overdue. A place also shows its open issues and its files.",
  tradeOff: "Equipment has to be in the Equipment tool before it can go on the map.",
  status: "proposed",
  order: 3,
};

export const Sketch = () =>
  KESTREL_WITH_EQUIPMENT && (
    <PageColumn title="Map" description={KESTREL_WITH_EQUIPMENT.name} size={1140}>
      <SketchedMap estate={KESTREL_WITH_EQUIPMENT} records={KESTREL_RECORDS} />
    </PageColumn>
  );
