import { Group, Text } from "@mantine/core";
import type { ReactNode } from "react";

import { AccountAvatar } from "../AccountAvatar.tsx";

type PersonCellProps = {
  name: string;
  /** Their part in it, or what's changed: "Managing agent", "Left Nov 30". */
  detail?: ReactNode;
  /** Their picture. Without one they get their initials. */
  src?: string | null;
};

/** Someone in a table, who may not have an account. */
export const PersonCell = ({ name, detail, src }: PersonCellProps) => (
  <Group gap={8} wrap="nowrap">
    <AccountAvatar src={src} name={name} size={28} />
    <div>
      <Text size="sm">{name}</Text>
      {detail && (
        <Text size="xs" c="dimmed">
          {detail}
        </Text>
      )}
    </div>
  </Group>
);
