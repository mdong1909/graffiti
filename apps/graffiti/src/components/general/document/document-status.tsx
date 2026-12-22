import type { ExtendedDocumentStatus } from '@graffiti/db/extended-document-status';
import { SignatureIcon } from '@graffiti/ui/icons/signature';
import { cn } from '@graffiti/ui/lib/utils';
import { CheckCircle2, Clock, File, TimerOff, XCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react/dist/lucide-react';
import type { HTMLAttributes } from 'react';

import classes from './document-status.module.css';

type FriendlyStatus = {
  label: string;
  labelExtended: string;
  icon?: LucideIcon;
};

export const FRIENDLY_STATUS_MAP: Record<ExtendedDocumentStatus, FriendlyStatus> = {
  PENDING: {
    label: 'Pending',
    labelExtended: 'Document pending',
    icon: Clock,
  },
  COMPLETED: {
    label: 'Completed',
    labelExtended: 'Document completed',
    icon: CheckCircle2,
  },
  DRAFT: {
    label: 'Draft',
    labelExtended: 'Document draft',
    icon: File,
  },
  REJECTED: {
    label: 'Rejected',
    labelExtended: 'Document rejected',
    icon: XCircle,
  },
  CANCELLED: {
    label: 'Cancelled',
    labelExtended: 'Document cancelled',
    icon: XCircle,
  },
  EXPIRED: {
    label: 'Expired',
    labelExtended: 'Document expired',
    icon: TimerOff,
  },
  INBOX: {
    label: 'Inbox',
    labelExtended: 'Document inbox',
    icon: SignatureIcon,
  },
  ALL: {
    label: 'All',
    labelExtended: 'Document All',
  },
};

export type DocumentStatusProps = HTMLAttributes<HTMLSpanElement> & {
  status: ExtendedDocumentStatus;
  inheritColor?: boolean;
};

export const DocumentStatus = ({ className, status, inheritColor, ...props }: DocumentStatusProps) => {
  const { label, icon: Icon } = FRIENDLY_STATUS_MAP[status];

  return (
    <span className={cn(classes.root, className)} {...props}>
      {Icon && <Icon size={16} className={classes.icon} data-status={inheritColor ? undefined : status} />}
      {label}
    </span>
  );
};
