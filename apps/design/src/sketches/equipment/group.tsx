import type { SketchInfo } from "../sketch";
import { EquipmentPage } from "./parts/equipment-page";

export const sketch: SketchInfo = {
  title: "Several of one thing",
  summary:
    "The three treadmills behind one tile: their issues and files together, and a row for each one with its place and serial number. Things nobody tells apart, like the lounge chairs, are only a number.",
  tradeOff: "Getting to Treadmill 2 takes a press more.",
  status: "proposed",
  order: 20,
};

export const Sketch = () => <EquipmentPage startsAt="treadmills" />;
