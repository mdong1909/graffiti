import { ActionIcon, Group } from "@mantine/core";

import type { SketchInfo } from "../sketch";
import type { SketchDocument } from "./parts/documents";
import { DocumentsTable } from "./parts/documents-table";
import { MAIN_ACTIONS } from "./parts/main-actions";
import { RowIcon } from "./parts/row-icon";
import { RowMenu } from "./parts/row-menu";

export const sketch: SketchInfo = {
  title: "One joined button",
  summary: "The main action and the menu share one outlined button, split down the middle.",
  tradeOff: "The clearest thing to press, and the heaviest column of the four.",
  alternativesFor: "Row actions",
  status: "draft",
  order: 3,
};

export const Sketch = () => (
  <DocumentsTable renderActions={(document) => <RowActions document={document} />} />
);

const RowActions = ({ document }: { document: SketchDocument }) => {
  const main = document.mainAction && MAIN_ACTIONS[document.mainAction];

  return (
    <Group justify="flex-end" wrap="nowrap">
      <ActionIcon.Group>
        {main && (
          <RowIcon
            icon={main.icon}
            label={main.label}
            isDisabled={main.isDisabled}
            size={30}
            variant={main.isYourTurn ? "filled" : "default"}
            color={main.isYourTurn ? "accent" : undefined}
          />
        )}
        <RowMenu document={document} variant="default" />
      </ActionIcon.Group>
    </Group>
  );
};
