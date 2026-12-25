import type { SketchInfo } from "../sketch";
import { SketchedEquipment } from "./parts/sketched-equipment";
import { useEquipment } from "./parts/use-equipment";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "A tile for each kind of thing, from A to Z. Things there are several of share one tile that says how many, and open to a row for each one with its place, serial number and files. Things nobody tells apart, like the lounge chairs, are only a number.",
  tradeOff: "Getting to Treadmill 2 takes a press more.",
  status: "mirror",
  alternativesFor: "Issues",
  order: 10,
};

export const Sketch = () => <SketchedEquipment {...useEquipment()} />;
