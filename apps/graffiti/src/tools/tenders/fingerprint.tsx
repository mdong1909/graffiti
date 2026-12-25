import { CopyButton } from "@graffiti/ui/CopyButton";
import { Group, Text } from "@mantine/core";

import classes from "./tenders.module.css";

/** A bid's fingerprint in full, to hold against the one in the vendor's receipt. */
export const Fingerprint = ({ sha256 }: { sha256: string }) => (
  <Group gap="xs" wrap="nowrap">
    <Text size="xs" c="dimmed" className={classes.fingerprint}>
      SHA-256 {sha256}
    </Text>
    <CopyButton value={sha256} label="Copy fingerprint" />
  </Group>
);
