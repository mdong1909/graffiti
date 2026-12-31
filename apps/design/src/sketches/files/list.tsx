import type { SketchInfo } from "../sketch";
import { EstateApp } from "./parts/estate-app";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "Every file is a short tile, the newest first unless it’s sorted another way, with its tags under its picture and how its signatures stand on the corner. Pointing at one shows the tags that didn’t fit. On a phone there’s one in a row. The search in the header is the only one. Upload via Email copies the address to forward files to.",
  tradeOff: "One plain list, so what needs something from you is on home.",
  alternativesFor: "The list",
  hasOwnShell: true,
  status: "mirror",
  order: 1,
};

export const Sketch = () => <EstateApp startsOn="files" />;
