import type { SketchInfo } from "../sketch";
import { MaintenancePage } from "./parts/maintenance-page";

export const sketch: SketchInfo = {
  title: "One item",
  summary:
    "Lift 2, with when it was last serviced and its warranty on top, then what is next, its open issues, its history and its files.",
  tradeOff: "It opens at the side like a file or a tender, so it has no page of its own.",
  status: "proposed",
  order: 30,
};

export const Sketch = () => <MaintenancePage opensOn="equipment" startsAt="lift-2" />;
