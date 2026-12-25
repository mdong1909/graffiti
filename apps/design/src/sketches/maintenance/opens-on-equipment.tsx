import type { SketchInfo } from "../sketch";
import { MaintenancePage } from "./parts/maintenance-page";

export const sketch: SketchInfo = {
  title: "Equipment list",
  summary:
    "It opens on every item from A to Z, with what is due next and whether it is overdue, and the timeline is the second view.",
  tradeOff: "Overdue servicing is spread through the list instead of on top.",
  alternativesFor: "What Maintenance opens on",
  status: "proposed",
  order: 11,
};

export const Sketch = () => <MaintenancePage opensOn="equipment" />;
