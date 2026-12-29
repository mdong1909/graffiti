import type { SketchInfo } from "../sketch";
import { PhoneTyping } from "./parts/phone-typing";

export const sketch: SketchInfo = {
  title: "Writing an update on a phone",
  summary:
    "Tap the box, and a drawn keyboard comes up as a phone’s would. The app’s header and tabs go, the page shrinks to what the keyboard leaves, and the box opens to four lines, then grows to nine. Tap the issue or put the keyboard away to stop, with the words kept.",
  tradeOff: "A long update scrolls inside the box, and the issue above it gets small.",
  hasOwnShell: true,
  status: "mirror",
  order: 3,
};

export const Sketch = () => <PhoneTyping />;
