import type { SketchInfo } from "../sketch";
import { ContactFieldsList } from "./parts/contact-fields-list";
import { EditPanel } from "./parts/edit-panel";
import { MoreActions } from "./parts/more-actions";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "Every contact is four open fields, named only by their placeholders, with a bin beside them.",
  tradeOff:
    "Three contacts are twelve boxes, and once one is filled in nothing says which field is which.",
  status: "mirror",
  alternativesFor: "Edit panel: contacts",
  order: 30,
};

export const Sketch = () => (
  <EditPanel contacts={<ContactFieldsList />} actions={<MoreActions />} />
);
