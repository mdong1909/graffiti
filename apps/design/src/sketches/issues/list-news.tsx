import type { SketchInfo } from "../sketch";
import { IssuesPage } from "./parts/issues-page";

export const sketch: SketchInfo = {
  title: "With the latest news",
  summary:
    "Each issue is a row with who has it, its latest news and how long ago that was. Press the circle to change its status. What has gone quiet comes first, then open problems, then regular servicing, which a switch hides unless it has gone quiet. Done is folded away.",
  tradeOff: "Two lines for each issue, so fewer fit on a screen.",
  alternativesFor: "The list",
  status: "proposed",
  order: 10,
};

export const Sketch = () => <IssuesPage />;
