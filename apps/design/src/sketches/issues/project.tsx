import type { SketchInfo } from "../sketch";
import { ProjectSketch } from "./parts/project-sketch";

export const sketch: SketchInfo = {
  title: "A project",
  summary:
    "A project is a filter over the issues. Under its name are its vendors, and Edit project changes them. Nothing is beside the list until you open an issue.",
  tradeOff: "Its files and latest updates are nowhere together.",
  status: "mirror",
  order: 60,
};

export const Sketch = () => <ProjectSketch startsOn="project" />;
