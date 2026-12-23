import { Group } from "@mantine/core";

import type { SketchInfo } from "../sketch";
import type { SketchDocument } from "./parts/documents";
import { DocumentsTable } from "./parts/documents-table";
import { RowIcon } from "./parts/row-icon";
import { RowMenu } from "./parts/row-menu";
import { getSeveralActions } from "./parts/several-actions";

export const sketch: SketchInfo = {
  title: "Main one boxed",
  summary:
    "Only the main action is outlined. Duplicate, Download and the menu are plain icons beside it.",
  tradeOff: "Shows which action comes first, but the plain icons look less like buttons.",
  alternativesFor: "Several icons",
  status: "draft",
  order: 8,
};

export const Sketch = () => (
  <DocumentsTable renderActions={(document) => <RowActions document={document} />} />
);

const RowActions = ({ document }: { document: SketchDocument }) => (
  <Group gap={4} justify="flex-end" wrap="nowrap">
    {getSeveralActions(document).map(({ label, icon, isYourTurn, isDisabled, isExtra }) => (
      <RowIcon
        key={label}
        icon={icon}
        label={label}
        isDisabled={isDisabled}
        {...(isExtra ? PLAIN : { variant: isYourTurn ? "light" : "default" })}
        {...(isYourTurn && { color: "accent" })}
      />
    ))}
    <RowMenu document={document} />
  </Group>
);

const PLAIN = { variant: "subtle", color: "gray" };
