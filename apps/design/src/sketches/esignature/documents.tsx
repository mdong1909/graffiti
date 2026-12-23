import type { SketchInfo } from "../sketch";
import { DocumentsPage } from "./parts/documents-page";

export const sketch: SketchInfo = {
  title: "Documents",
  summary:
    "The documents list as the app has it: a click on a row opens the contract, where its actions are.",
  tradeOff:
    "Signing, resending or downloading one document takes a click more, on the contract’s own page.",
  status: "mirror",
  order: 1,
};

export const Sketch = () => <DocumentsPage />;
