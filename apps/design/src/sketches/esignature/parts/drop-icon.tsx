import { Loader } from "@mantine/core";
import { UploadSimpleIcon, WarningCircleIcon } from "@phosphor-icons/react";

import type { Drop } from "./drop-window";

export const DropIcon = ({ state, size }: { state: Drop["state"]; size: number }) => {
  if (state === "sending") {
    return <Loader size={size} color="currentColor" />;
  }

  return state === "refused" ? (
    <WarningCircleIcon size={size} weight="fill" />
  ) : (
    <UploadSimpleIcon size={size} />
  );
};
