import type { SketchInfo } from "../sketch";
import { EstateApp } from "./parts/estate-app";

export const sketch: SketchInfo = {
  title: "Task list",
  summary:
    "A yellow list of things to do, the most pressing first. Each says what to do and why, with a small page beside it, and pressing it opens the file. It goes from the list once it’s done.",
  tradeOff:
    "The pages are too small to read, the circles only look like boxes to tick, and these files can’t be picked with the ones below.",
  adds: ["FileTile", "FileTiles", "ActionItems"],
  alternativesFor: "Home",
  hasOwnShell: true,
  status: "proposed",
  order: 4,
};

export const Sketch = () => <EstateApp home="tasks" />;
