import type { SketchInfo } from "../sketch";
import { EstateApp } from "./parts/estate-app";

export const sketch: SketchInfo = {
  title: "A file’s project",
  summary:
    "The project, then the issue, on a line over the tags of an open file, on both of its tabs. An issue in no project stays among its details.",
  tradeOff: "The PDF starts a line lower, for the files that are in a project.",
  hasOwnShell: true,
  status: "mirror",
  order: 30,
};

export const Sketch = () => <EstateApp startsOn="files" startsAt="colours" />;
