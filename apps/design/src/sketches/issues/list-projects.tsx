import type { SketchInfo } from "../sketch";
import { ProjectSketch } from "./parts/project-sketch";

export const sketch: SketchInfo = {
  title: "Projects in the list of issues",
  summary:
    "A row whose issue is in a project ends with a folder and the project’s name. With a project picked it goes, since every row would say the same.",
  tradeOff: "Those rows are a line taller.",
  status: "mirror",
  order: 40,
};

export const Sketch = () => <ProjectSketch startsOn="all" />;
