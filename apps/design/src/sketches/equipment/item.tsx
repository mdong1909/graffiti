import type { SketchInfo } from "../sketch";
import { EquipmentPage } from "./parts/equipment-page";

export const sketch: SketchInfo = {
  title: "One of them",
  summary:
    "Lift 2, with its details, its open issues, its files and its past issues, which are its history. It includes what covers all the lifts, such as their contract.",
  tradeOff: "Its history is only as complete as the issues about it.",
  status: "proposed",
  order: 30,
};

export const Sketch = () => <EquipmentPage startsAt="lift-2" />;
