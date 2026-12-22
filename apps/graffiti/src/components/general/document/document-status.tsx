import type { ExtendedDocumentStatus } from '@graffiti/db/extended-document-status';
import { cn } from '@graffiti/ui/lib/utils';
import {
  CheckCircleIcon,
  ClockIcon,
  FileIcon,
  HourglassSimpleLowIcon,
  SignatureIcon,
  XCircleIcon,
} from '@phosphor-icons/react';
import type { Icon } from '@phosphor-icons/react';
import type { HTMLAttributes } from 'react';

import classes from './document-status.module.css';

type FriendlyStatus = {
  label: string;
  labelExtended: string;
  icon?: Icon;
};

export const FRIENDLY_STATUS_MAP: Record<ExtendedDocumentStatus, FriendlyStatus> = {
  PENDING: {
    label: 'Pending',
    labelExtended: 'Document pending',
    icon: ClockIcon,
  },
  COMPLETED: {
    label: 'Completed',
    labelExtended: 'Document completed',
    icon: CheckCircleIcon,
  },
  DRAFT: {
    label: 'Draft',
    labelExtended: 'Document draft',
    icon: FileIcon,
  },
  REJECTED: {
    label: 'Rejected',
    labelExtended: 'Document rejected',
    icon: XCircleIcon,
  },
  CANCELLED: {
    label: 'Cancelled',
    labelExtended: 'Document cancelled',
    icon: XCircleIcon,
  },
  EXPIRED: {
    label: 'Expired',
    labelExtended: 'Document expired',
    icon: HourglassSimpleLowIcon,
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
