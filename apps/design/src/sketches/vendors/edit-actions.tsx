import type { SketchInfo } from "../sketch";
import { ContactFieldsList } from "./parts/contact-fields-list";
import { EditPanel } from "./parts/edit-panel";
import { MoreActions } from "./parts/more-actions";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "Under the fields, More has Merge with another…, and Delete… for a vendor nothing links to. Everything else is on the vendor’s page: inviting, projects, and ending everyone’s access in its ⋯.",
  tradeOff:
    "What can be done to a vendor is in three places, and a vendor that can’t be deleted doesn’t say why.",
  status: "mirror",
  alternativesFor: "Edit panel: actions",
  order: 40,
};

export const Sketch = () => (
  <EditPanel contacts={<ContactFieldsList />} actions={<MoreActions />} />
);
