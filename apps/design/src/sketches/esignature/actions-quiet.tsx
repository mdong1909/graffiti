import { Group } from "@mantine/core";

import type { SketchInfo } from "../sketch";
import type { SketchDocument } from "./parts/documents";
import { DocumentsTable } from "./parts/documents-table";
import { MAIN_ACTIONS } from "./parts/main-actions";
import { RowIcon } from "./parts/row-icon";
import { RowMenu } from "./parts/row-menu";

import classes from "./actions-quiet.module.css";

export const sketch: SketchInfo = {
  title: "Only your turn stands out",
  summary:
    "Sign and Approve are solid green. Every other icon is plain gray and darkens with its row.",
  tradeOff: "Edit and Download look less like buttons until you point at the row.",
  alternativesFor: "Row actions",
  status: "draft",
  order: 2,
};

export const Sketch = () => (
  <DocumentsTable renderActions={(document) => <RowActions document={document} />} />
);

const RowActions = ({ document }: { document: SketchDocument }) => {
  const main = document.mainAction && MAIN_ACTIONS[document.mainAction];

  return (
    <Group gap={4} justify="flex-end" wrap="nowrap">
      {main && (
        <RowIcon
          icon={main.icon}
          label={main.label}
          isDisabled={main.isDisabled}
          variant={main.isYourTurn ? "filled" : "subtle"}
          color={main.isYourTurn ? "accent" : "gray"}
          className={main.isYourTurn ? undefined : classes.quiet}
        />
      )}
      <RowMenu document={document} />
    </Group>
  );
};
