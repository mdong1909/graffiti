import { EstateApp } from "../files/parts/estate-app";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "Issues in Home’s feed",
  summary:
    "An issue has one post for good, among the files. Its updates are the post’s comments, and one written there is added to the issue. Pressing its name opens it.",
  tradeOff: "A busy issue moves up with each update, so quieter ones are further down.",
  hasOwnShell: true,
  status: "mirror",
  order: 2,
};

export const Sketch = () => <EstateApp startsOn="home" />;
