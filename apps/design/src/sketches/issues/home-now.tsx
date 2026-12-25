import { EstateApp } from "../files/parts/estate-app";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "In the app",
  summary: "Home as it is now: the files that need something from you, then what happened.",
  tradeOff: "It says nothing about issues.",
  alternativesFor: "Issues on Home",
  hasOwnShell: true,
  status: "mirror",
  order: 39,
};

export const Sketch = () => <EstateApp startsOn="home" />;
