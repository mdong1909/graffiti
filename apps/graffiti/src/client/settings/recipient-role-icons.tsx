import type { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { CopyIcon, EyeIcon, PencilLineIcon, SealCheckIcon, UserIcon } from "@phosphor-icons/react";
import type { JSX } from "react";

export const ROLE_ICONS: Record<RecipientRole, JSX.Element> = {
  SIGNER: <PencilLineIcon size={16} />,
  APPROVER: <SealCheckIcon size={16} />,
  CC: <CopyIcon size={16} />,
  VIEWER: <EyeIcon size={16} />,
  ASSISTANT: <UserIcon size={16} />,
};
