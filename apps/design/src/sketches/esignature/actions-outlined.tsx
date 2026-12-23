import type { SketchInfo } from "../sketch";
import { DocumentsTable } from "./parts/documents-table";
import { OutlinedAction } from "./parts/outlined-action";

export const sketch: SketchInfo = {
  title: "Outlined (before)",
  summary: "What the page had first: an outlined button for the main action, then the menu.",
  tradeOff: "Every row carries a box, so the ones waiting on you compete with the drafts.",
  alternativesFor: "Row actions",
  status: "draft",
  order: 1,
};

export const Sketch = () => (
  <DocumentsTable renderActions={(document) => <OutlinedAction document={document} />} />
);
