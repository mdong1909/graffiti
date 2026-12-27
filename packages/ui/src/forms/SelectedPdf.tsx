import { numberFormats } from "@graffiti/shared/format/format.js";
import { Anchor, Group, Text } from "@mantine/core";
import { useCallback } from "react";

import { useTimeClock } from "../TimeProvider";

import classes from "./SelectedPdf.module.css";

export const SelectedPdf = ({ file }: { file: File }) => {
  const numbers = numberFormats(useTimeClock().region);
  const preview = useCallback(
    (link: HTMLAnchorElement | null) => {
      if (!link) {
        return;
      }
      const url = URL.createObjectURL(file.slice(0, file.size, "application/pdf"));
      link.href = url;
      return () => URL.revokeObjectURL(url);
    },
    [file],
  );

  return (
    <Group gap="xs">
      <Anchor
        ref={preview}
        target="_blank"
        rel="noopener noreferrer"
        size="sm"
        className={classes.name}
      >
        Preview {file.name}
      </Anchor>
      <Text size="sm" c="dimmed">
        {numbers.fileSize(file.size)}
      </Text>
    </Group>
  );
};
