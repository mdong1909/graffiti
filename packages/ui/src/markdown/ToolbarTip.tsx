import { Group } from "@mantine/core";

import { KeyCaps } from "../KeyCaps.tsx";

/** A floating toolbar button's tooltip: what it does, then its keys, if it has any. */
export function ToolbarTip({ label, keys }: { label: string; keys?: ReadonlyArray<string> }) {
  return (
    <Group gap={8} wrap="nowrap">
      {label}
      {keys && <KeyCaps keys={keys} />}
    </Group>
  );
}
