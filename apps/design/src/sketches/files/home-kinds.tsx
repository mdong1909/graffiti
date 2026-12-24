import type { SketchInfo } from "../sketch";
import { EstateApp } from "./parts/estate-app";

export const sketch: SketchInfo = {
  title: "By kind",
  summary:
    "The pages side by side in small groups, each named for what it needs: to sign, refused, ending soon, drafts. A kind with nothing in it isn’t there.",
  tradeOff: "More headings for a few files, and the groups wrap unevenly once there are many.",
  adds: ["FileTile", "FileTiles", "ActionItems"],
  alternativesFor: "Home",
  hasOwnShell: true,
  status: "proposed",
  order: 3,
};

export const Sketch = () => <EstateApp home="kinds" />;
