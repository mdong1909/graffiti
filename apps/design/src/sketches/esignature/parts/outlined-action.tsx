import { Group } from "@mantine/core";

import type { SketchDocument } from "./documents";
import { MAIN_ACTIONS } from "./main-actions";
import { RowIcon } from "./row-icon";
import { RowMenu } from "./row-menu";

/** What the page had first: one outlined button, tinted when it's your turn, then the menu. */
export const OutlinedAction = ({ document }: { document: SketchDocument }) => {
  const main = document.mainAction && MAIN_ACTIONS[document.mainAction];

  return (
    <Group gap={4} justify="flex-end" wrap="nowrap">
      {main && (
        <RowIcon
          icon={main.icon}
          label={main.label}
          isDisabled={main.isDisabled}
          variant={main.isYourTurn ? "light" : "default"}
          color={main.isYourTurn ? "accent" : undefined}
        />
      )}
      <RowMenu document={document} />
    </Group>
  );
};
