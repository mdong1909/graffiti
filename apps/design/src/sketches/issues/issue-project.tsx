import type { SketchInfo } from "../sketch";
import { ProjectSketch } from "./parts/project-sketch";

export const sketch: SketchInfo = {
  title: "An issue’s project",
  summary:
    "The project is beside the issue’s number, in the bar that stays as the issue scrolls. Press it to move the issue.",
  tradeOff: "The bar is fuller, and on a phone a long project name is cut.",
  status: "mirror",
  order: 50,
};

export const Sketch = () => <ProjectSketch startsOn="issue" />;
