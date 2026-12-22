import type { RecipientRole } from '@graffiti/db/enums';
import { BadgeCheck, Copy, Eye, PencilLine, User } from 'lucide-react';
import type { JSX } from 'react';

export const ROLE_ICONS: Record<RecipientRole, JSX.Element> = {
  SIGNER: <PencilLine size={16} />,
  APPROVER: <BadgeCheck size={16} />,
  CC: <Copy size={16} />,
  VIEWER: <Eye size={16} />,
  ASSISTANT: <User size={16} />,
};
