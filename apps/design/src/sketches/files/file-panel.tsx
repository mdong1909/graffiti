import type { SketchInfo } from "../sketch";
import { EstateApp } from "./parts/estate-app";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "A tile opens the file in a panel over the tiles, with the PDF and its details on two tabs, and arrows to the next file. Beside the tabs is the next thing to do about its signatures, with a menu while it's out for signing. Details lists who signs, with the button to email them again or copy their link, then the audit logs, the requests before and what has happened to the file. The fields still to sign are drawn on the PDF.",
  tradeOff: "The PDF gets half the window, and who has signed is a tab away from it.",
  alternativesFor: "How a file opens",
  hasOwnShell: true,
  status: "mirror",
  order: 11,
};

export const Sketch = () => <EstateApp startsOn="files" startsAt="pool" />;
