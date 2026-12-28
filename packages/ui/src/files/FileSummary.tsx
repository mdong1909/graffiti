import { Text } from "@mantine/core";
import { FileIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./FileSummary.module.css";

/** A file in a few words, to recognise it by: a small first page, its name, and a line about it. */
export function FileSummary({
  picture,
  name,
  about,
}: {
  /** Its first page or the photo it is. An icon stands in for a file without one. */
  picture?: ReactNode;
  /** Such as a link to it. */
  name: ReactNode;
  /** Its line is kept while this is still loading. */
  about?: ReactNode;
}) {
  return (
    <div className={classes.summary}>
      <div className={classes.picture} aria-hidden>
        {picture ?? <FileIcon size={20} className={classes.noPicture} />}
      </div>
      <div className={classes.words}>
        <Text size="sm" fw={500} lineClamp={2}>
          {name}
        </Text>
        <Text size="xs" c="dimmed" className={classes.about}>
          {about}
        </Text>
      </div>
    </div>
  );
}
