import type { SketchInfo } from "../sketch";
import { ProjectSketch } from "./parts/project-sketch";

export const sketch: SketchInfo = {
  title: "Vendor names",
  summary:
    "Several vendors are their marks, overlapping, and “4 vendors”. One alone keeps its name, without “Pte. Ltd.”. Press either for every whole name, which is also where one is taken off.",
  tradeOff: "Initials say little until you know the companies, and the names are a press away.",
  status: "mirror",
  order: 30,
};

export const Sketch = () => <ProjectSketch startsOn="issue" />;
