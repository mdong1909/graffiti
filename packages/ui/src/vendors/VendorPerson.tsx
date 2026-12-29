import { Box, Group, Text } from "@mantine/core";

import { AccountAvatar } from "../AccountAvatar.tsx";
import type { Action } from "../actions.ts";
import { ActionsButton } from "../ActionsButton.tsx";
import { ContextMenu } from "../ContextMenu.tsx";

type VendorPersonProps = {
  name: string;
  /** Under their name, the first in place of a title. */
  lines: ReadonlyArray<string>;
  actions: ReadonlyArray<Action>;
};

/** Someone in a grid of a vendor's people: their face, their name and up to two lines, with what can be done in a ⋯. */
export const VendorPerson = ({ name, lines, actions }: VendorPersonProps) => (
  <ContextMenu actions={() => actions}>
    <Group gap="sm" wrap="nowrap" align="flex-start">
      <AccountAvatar name={name} size={36} />
      <Box miw={0} lh={1.3}>
        <Text size="sm" fw={500} truncate title={name}>
          {name}
        </Text>
        {lines.map((line) => (
          <Text key={line} size="xs" mt={3} c="dimmed" truncate title={line}>
            {line}
          </Text>
        ))}
      </Box>
      <ActionsButton actions={() => actions} size="sm" label={`More for ${name}`} />
    </Group>
  </ContextMenu>
);
