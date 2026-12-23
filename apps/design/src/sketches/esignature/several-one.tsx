import type { SketchInfo } from "../sketch";
import { DocumentsTable } from "./parts/documents-table";
import { OutlinedAction } from "./parts/outlined-action";

export const sketch: SketchInfo = {
  title: "One icon (before)",
  summary: "The outlined button the page had first, with everything else in the menu.",
  tradeOff: "Duplicate, Download and Resend take two clicks.",
  alternativesFor: "Several icons",
  status: "draft",
  order: 5,
};

export const Sketch = () => (
  <DocumentsTable renderActions={(document) => <OutlinedAction document={document} />} />
);
