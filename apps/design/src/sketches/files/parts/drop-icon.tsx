import { UploadSimpleIcon, WarningCircleIcon } from "@phosphor-icons/react";

import type { Drop } from "./drop-window";

export const DropIcon = ({ state, size }: { state: Drop["state"]; size: number }) =>
  state === "refused" ? (
    <WarningCircleIcon size={size} weight="fill" />
  ) : (
    <UploadSimpleIcon size={size} />
  );
