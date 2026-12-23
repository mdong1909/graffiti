import { Group } from "@mantine/core";
import { CopyIcon, DownloadSimpleIcon } from "@phosphor-icons/react";

import type { SketchInfo } from "../sketch";
import type { SketchDocument } from "./parts/documents";
import { DocumentsTable } from "./parts/documents-table";
import { MAIN_ACTIONS } from "./parts/main-actions";
import { RowIcon } from "./parts/row-icon";
import { RowMenu } from "./parts/row-menu";

import classes from "./actions-on-hover.module.css";

export const sketch: SketchInfo = {
  title: "More on hover",
  summary:
    "At rest a row shows only Sign or Approve and its menu. Pointing at it brings out Edit, Duplicate and Download, one click each.",
  tradeOff:
    "The calmest table, but you find the actions by pointing. A phone has no hover, so it uses the menu.",
  alternativesFor: "Row actions",
  status: "draft",
  order: 4,
};

export const Sketch = () => (
  <DocumentsTable renderActions={(document) => <RowActions document={document} />} />
);

const RowActions = ({ document }: { document: SketchDocument }) => {
  const main = document.mainAction && MAIN_ACTIONS[document.mainAction];
  const isYourTurn = Boolean(main && main.isYourTurn);

  return (
    <Group gap={4} justify="flex-end" wrap="nowrap">
      <div className={classes.onHover}>
        {document.mainAction === "edit" && (
          <RowIcon icon={MAIN_ACTIONS.edit.icon} label="Edit" variant="subtle" color="gray" />
        )}
        <RowIcon icon={CopyIcon} label="Duplicate" variant="subtle" color="gray" />
        <RowIcon icon={DownloadSimpleIcon} label="Download" variant="subtle" color="gray" />
      </div>
      {main && isYourTurn && (
        <RowIcon icon={main.icon} label={main.label} variant="filled" color="accent" />
      )}
      <RowMenu document={document} />
    </Group>
  );
};
