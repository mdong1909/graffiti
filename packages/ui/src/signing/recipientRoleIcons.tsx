import type { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { CopyIcon, PencilLineIcon } from "@phosphor-icons/react";
import type { JSX } from "react";

export const ROLE_ICONS: Record<RecipientRole, JSX.Element> = {
  SIGNER: <PencilLineIcon size={16} />,
  CC: <CopyIcon size={16} />,
};
