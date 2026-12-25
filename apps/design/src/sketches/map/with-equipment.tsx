import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";
import { KESTREL_RECORDS, KESTREL_WITH_EQUIPMENT } from "./parts/kestrel-gardens";
import { SketchedMap } from "./parts/sketched-map";

export const sketch: SketchInfo = {
  title: "With equipment and issues",
  summary:
    "The same map once Maintenance and Issues are in the app. Equipment comes from Maintenance, and its pin is red while its servicing is overdue. A place also shows its open issues and its files.",
  tradeOff: "Equipment has to be in Maintenance before it can go on the map.",
  status: "proposed",
  order: 3,
};

export const Sketch = () =>
  KESTREL_WITH_EQUIPMENT && (
    <PageColumn title="Map" description={KESTREL_WITH_EQUIPMENT.name} size={1240}>
      <SketchedMap estate={KESTREL_WITH_EQUIPMENT} records={KESTREL_RECORDS} />
    </PageColumn>
  );
