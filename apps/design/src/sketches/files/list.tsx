import type { SketchInfo } from "../sketch";
import { EstateApp } from "./parts/estate-app";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "Every file is a short tile, the newest first unless it’s sorted another way, with its description and what it's waiting for on it. The search in the header is the only one.",
  tradeOff: "One plain list, so what needs something from you is on home.",
  alternativesFor: "The list",
  hasOwnShell: true,
  status: "mirror",
  order: 1,
};

export const Sketch = () => <EstateApp startsOn="files" />;
