import type { ButtonProps } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";

import { LoadingButton } from "./LoadingButton.tsx";

/**
 * The Done that ends a mode a page works in, in place: planning a time in a section, customizing
 * a page, editing a profile. A filled button with a check, so leaving a mode always looks the
 * same. Its color is the page's accent (`PageAccent`) unless the mode has one of its own;
 * `size` follows what's around it.
 */
export function DoneButton({
  onClick,
  ...props
}: Omit<ButtonProps, "leftSection" | "children"> & { onClick: () => void }) {
  return (
    <LoadingButton
      {...props}
      loadingLabel="Saving…"
      leftSection={<CheckIcon size={14} />}
      onClick={onClick}
    >
      Done
    </LoadingButton>
  );
}
