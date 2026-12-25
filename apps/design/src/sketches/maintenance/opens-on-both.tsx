import type { SketchInfo } from "../sketch";
import { MaintenancePage } from "./parts/maintenance-page";

export const sketch: SketchInfo = {
  title: "Both on one page",
  summary:
    "What is overdue or open now, then the equipment list under it. There is no second view.",
  tradeOff:
    "It leaves out the later months, and the days contracts and warranties end are only on each item.",
  alternativesFor: "What Maintenance opens on",
  status: "proposed",
  order: 12,
};

export const Sketch = () => <MaintenancePage opensOn="both" />;
