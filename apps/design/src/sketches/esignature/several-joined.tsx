import { RowActions } from "@graffiti/ui/tables/RowActions";
import type { RowIconAction, RowMenuAction } from "@graffiti/ui/tables/RowActions";
import { ClockCounterClockwiseIcon, TrashIcon } from "@phosphor-icons/react";

import type { SketchInfo } from "../sketch";
import type { SketchDocument } from "./parts/documents";
import { DocumentsTable } from "./parts/documents-table";
import { getSeveralActions } from "./parts/several-actions";

export const sketch: SketchInfo = {
  title: "One strip (chosen)",
  summary:
    "The actions and the menu share one outline, split by thin lines. The menu opens clear of the icons and leaves out what they do. A phone keeps the main icon beside the menu, which takes the others.",
  tradeOff: "Tidier than separate boxes, but Duplicate and Download take two taps on a phone.",
  adds: ["RowActions"],
  alternativesFor: "Several icons",
  status: "approved",
  order: 7,
};

export const Sketch = () => (
  <DocumentsTable
    renderActions={(document) => (
      <RowActions name={document.title} actions={getActions(document)} menu={getMenu(document)} />
    )}
  />
);

// The first is what a phone keeps, unless it's one every row has: then that's Download.
const getActions = (document: SketchDocument): ReadonlyArray<RowIconAction> => {
  const actions = getSeveralActions(document);
  const main = actions.find((action) => !action.isExtra) ?? actions.at(-1);

  return actions.map((action) => ({
    ...action,
    isMain: action === main,
  }));
};

const getMenu = ({ status }: SketchDocument): ReadonlyArray<RowMenuAction> => {
  if (status === "Draft") {
    return [{ label: "Delete", icon: TrashIcon, isDestructive: true }];
  }

  return status === "Pending" ? [{ label: "Resend", icon: ClockCounterClockwiseIcon }] : [];
};
