import type { SketchInfo } from "../sketch";
import { FilesList } from "./parts/files-list";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "A row opens the file in a panel beside the table, with the PDF and its details on two tabs, and arrows to the next file. Beside the tabs are the next thing to do about its signatures and a menu with the rest, and Details lists who signs, what has happened and the requests before. The fields still to sign are drawn on the PDF.",
  tradeOff: "The PDF gets half the window, and who has signed is a tab away from it.",

  alternativesFor: "How a file opens",

  status: "approved",
  order: 11,
};

export const Sketch = () => <FilesList startsAt="pool" />;
