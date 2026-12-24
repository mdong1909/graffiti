import type { SketchInfo } from "../sketch";
import { FilesList } from "./parts/files-list";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "A row opens the file in a panel beside the table, with the PDF and its details on two tabs, and arrows to the next file. Signing has its own pages elsewhere. The new home opens files the same way, with signing in the panel.",
  tradeOff: "The PDF gets half the window, and who has signed isn’t shown here.",

  alternativesFor: "How a file opens",

  status: "approved",
  order: 11,
};

export const Sketch = () => <FilesList startsAt="housekeeping" />;
