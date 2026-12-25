import type { SketchInfo } from "../sketch";
import { EquipmentPage } from "./parts/equipment-page";

export const sketch: SketchInfo = {
  title: "Equipment",
  summary:
    "A tile for each kind of thing, from A to Z, like Recent on Gravity’s homepage. Things there are several of share one tile that says how many. The number beside a name is its open issues, in red when one is overdue.",
  tradeOff: "What is due next isn’t here. That is in Issues, once its schedule opens one.",
  status: "proposed",
  order: 10,
};

export const Sketch = () => <EquipmentPage />;
