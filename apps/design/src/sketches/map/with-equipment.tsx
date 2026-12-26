import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";
import { KESTREL_RECORDS, KESTREL_WITH_EQUIPMENT } from "./parts/kestrel-gardens";
import { SketchedMap } from "./parts/sketched-map";

export const sketch: SketchInfo = {
  title: "With issues",
  summary:
    "The same map once an issue can be about a place or a piece of equipment. A pin is red while an issue about it is overdue. A place also shows its open issues and its files.",
  tradeOff: "A place says what is open there only when whoever reported it said where it is.",
  status: "proposed",
  order: 3,
};

export const Sketch = () =>
  KESTREL_WITH_EQUIPMENT && (
    <PageColumn title="Map" description={KESTREL_WITH_EQUIPMENT.name} size={1140}>
      <SketchedMap estate={KESTREL_WITH_EQUIPMENT} records={KESTREL_RECORDS} />
    </PageColumn>
  );
