import type { SketchInfo } from "../sketch";
import { EstateApp } from "./parts/estate-app";

export const sketch: SketchInfo = {
  title: "One row",
  summary:
    "Everything that needs something from you in one row of pages, the most pressing first, with a badge that says what it needs. Every other file is a short tile below.",
  tradeOff: "The kinds are told apart only by their badges, and nothing says what to press.",
  adds: ["FileTile", "FileTiles", "ActionItems"],
  alternativesFor: "Home",
  hasOwnShell: true,
  status: "proposed",
  order: 2,
};

export const Sketch = () => <EstateApp home="row" />;
