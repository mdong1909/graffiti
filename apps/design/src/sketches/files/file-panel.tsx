import type { SketchInfo } from "../sketch";
import { EstateApp } from "./parts/estate-app";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "A tile opens the file in a panel over the tiles, with the PDF and its details on two tabs, its tags under them, and arrows to the next file. Beside the tabs is the next thing to do about its signatures, with the rest in a menu. In Details, a click on the description or the vendor changes it. Then it lists who signs, with the button to email them again or copy their link, the audit log once it’s sent, and the requests before. The fields still to sign are drawn on the PDF.",
  tradeOff: "The PDF gets half the window, and who has signed is a tab away from it.",
  alternativesFor: "How a file opens",
  hasOwnShell: true,
  status: "mirror",
  order: 11,
};

export const Sketch = () => <EstateApp startsOn="files" startsAt="pool" />;
