import { Group } from "@mantine/core";

import type { SketchInfo } from "../sketch";
import type { SketchDocument } from "./parts/documents";
import { DocumentsTable } from "./parts/documents-table";
import { RowIcon } from "./parts/row-icon";
import { RowMenu } from "./parts/row-menu";
import { getSeveralActions } from "./parts/several-actions";

export const sketch: SketchInfo = {
  title: "A box each",
  summary: "Every action is its own outlined button, then the menu.",
  tradeOff: "Each one is plainly a button, but ten rows of them are a wall of boxes.",
  alternativesFor: "Several icons",
  status: "draft",
  order: 6,
};

export const Sketch = () => (
  <DocumentsTable renderActions={(document) => <RowActions document={document} />} />
);

const RowActions = ({ document }: { document: SketchDocument }) => (
  <Group gap={4} justify="flex-end" wrap="nowrap">
    {getSeveralActions(document).map(({ label, icon, isYourTurn, isDisabled }) => (
      <RowIcon
        key={label}
        icon={icon}
        label={label}
        isDisabled={isDisabled}
        variant={isYourTurn ? "light" : "default"}
        color={isYourTurn ? "accent" : undefined}
      />
    ))}
    <RowMenu document={document} />
  </Group>
);
