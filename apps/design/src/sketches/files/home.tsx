import type { SketchInfo } from "../sketch";
import { EstateApp } from "./parts/estate-app";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "The wordmark, then a pile of pages for each kind of file that needs something from you: to sign, refused, a signer who left, ending soon, drafts. Press one to lay its files out below. A pile of one opens its file. Every other file is a short tile, and the search in the header is the only one.",
  tradeOff: "Short however many files there are, but the names in a pile are one press away.",
  alternativesFor: "Home",
  hasOwnShell: true,
  status: "mirror",
  order: 1,
};

export const Sketch = () => <EstateApp />;
