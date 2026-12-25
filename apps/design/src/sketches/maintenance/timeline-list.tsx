import type { SketchInfo } from "../sketch";
import { MaintenancePage } from "./parts/maintenance-page";

export const sketch: SketchInfo = {
  title: "A list for each month",
  summary:
    "What is overdue, then a list for each month. The square is the day, and its color says whether it is overdue, open, planned, or the day something ends.",
  tradeOff: "Monthly servicing repeats in every month, and the whole year is a long page.",
  alternativesFor: "How the timeline looks",
  status: "proposed",
  order: 20,
};

export const Sketch = () => <MaintenancePage />;
