import type { SketchInfo } from "../sketch";
import { FilesList } from "./parts/files-list";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "Every upload and signed contract in one table, with one search over everything in it and inside the PDFs. A row opens its PDF in a panel beside the table, with its details on a second tab. A click outside closes it, and another row changes what’s in it. A file that was never sent can be deleted, and stays in the trash for 30 days.",
  tradeOff:
    "Nothing to learn but a search box, though there is no list of the contracts that need checking.",
  alternativesFor: "Home",
  status: "mirror",
  order: 1,
};

export const Sketch = () => <FilesList />;
