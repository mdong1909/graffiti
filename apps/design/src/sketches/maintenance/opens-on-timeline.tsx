import type { SketchInfo } from "../sketch";
import { MaintenancePage } from "./parts/maintenance-page";

export const sketch: SketchInfo = {
  title: "Timeline",
  summary: "It opens on what is overdue and what is coming, and the equipment is the second view.",
  tradeOff: "Finding Lift 2 takes a press more.",
  alternativesFor: "What Maintenance opens on",
  status: "proposed",
  order: 10,
};

export const Sketch = () => <MaintenancePage />;
