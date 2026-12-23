import { Drawer } from "@mantine/core";
import { fbs } from "fbtee";
import type { ReactNode } from "react";

import { OverlayHeader } from "./OverlayHeader.tsx";

import classes from "./theme/PopoverPanel.module.css";

/**
 * What a dropdown is on a phone: a sheet from the bottom, as tall as its content up to most of the
 * screen, with the header dialogs have. `PopoverPanel` and `OverlapStack`'s "+N" open as one.
 */
export function PhoneSheet({
  opened,
  onClose,
  title,
  actions,
  children,
}: {
  opened: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Beside the title, before close. */
  actions?: ReactNode | undefined;
  children: ReactNode;
}) {
  return (
    <Drawer.Root
      opened={opened}
      onClose={onClose}
      position="bottom"
      classNames={{ content: classes.sheet }}
    >
      <Drawer.Overlay />
      <Drawer.Content>
        <OverlayHeader
          title={title}
          titleComponent={Drawer.Title}
          actions={actions}
          close={
            <Drawer.CloseButton
              size="sm"
              aria-label={fbs("Close", "Names the × that closes a sheet on a phone")}
            />
          }
        />
        <Drawer.Body className={classes.sheetBody}>{children}</Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  );
}
