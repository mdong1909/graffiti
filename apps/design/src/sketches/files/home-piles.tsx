import type { SketchInfo } from "../sketch";
import { EstateApp } from "./parts/estate-app";

export const sketch: SketchInfo = {
  title: "Piles",
  summary:
    "A pile of pages for each kind, with how many are in it. Press one to lay its files out below. A pile of one opens its file. They have no heading, since each pile says what it is.",
  tradeOff: "The shortest however many files there are, but their names are one press away.",
  adds: ["FileTile", "FileTiles", "ActionItems"],
  alternativesFor: "Home",
  hasOwnShell: true,
  status: "approved",
  order: 5,
};

export const Sketch = () => <EstateApp home="piles" />;
