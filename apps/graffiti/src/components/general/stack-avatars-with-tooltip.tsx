import { DocumentStatus } from '@graffiti/db/enums';
import { useCopyToClipboard } from '@graffiti/lib/client-only/hooks/use-copy-to-clipboard';
import {
  getExtraRecipientsType,
  getRecipientType,
  RecipientStatusType,
} from '@graffiti/lib/client-only/recipient-type';
import { getAppUrl } from '@graffiti/lib/constants/app';
import { RECIPIENT_ROLES_DESCRIPTION } from '@graffiti/lib/constants/recipient-roles';
import type { TRecipientLite } from '@graffiti/lib/types/recipient';
import { recipientAbbreviation } from '@graffiti/lib/utils/recipient-formatter';
import { cn } from '@graffiti/ui/lib/utils';
import { PopoverHover } from '@graffiti/ui/primitives/popover';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Text } from '@mantine/core';
import {
  CheckCircleIcon,
  CheckIcon,
  CircleDashedIcon,
  ClockIcon,
  CopyIcon,
  EnvelopeOpenIcon,
  XCircleIcon,
} from '@phosphor-icons/react';
import type { Icon } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { StackAvatar } from './stack-avatar';
import classes from './stack-avatars-with-tooltip.module.css';

export type StackAvatarsWithTooltipProps = {
  documentStatus: DocumentStatus;
  recipients: Array<TRecipientLite>;
  position?: 'top' | 'bottom';
  children?: React.ReactNode;
};

export const StackAvatarsWithTooltip = ({
  documentStatus,
  recipients,
  position,
  children,
}: StackAvatarsWithTooltipProps) => {
  const sections = useMemo(() => {
    const groups = groupRecipientsByStatus(recipients);

    return RECIPIENT_STATUS_SECTIONS.flatMap((section) =>
      groups[section.type].length > 0 ? [{ ...section, recipients: groups[section.type] }] : [],
    );
  }, [recipients]);

  const canCopySigningLink = documentStatus === DocumentStatus.PENDING;

  return (
    <PopoverHover
      trigger={children || <RecipientAvatarStack recipients={recipients} />}
      contentProps={{
        className: classes.content,
        side: position,
        // Keep clear of the sticky app header (h-16, z-[60]) which paints above popovers.
        collisionPadding: { top: 72, bottom: 8, left: 8, right: 8 },
        // Opened via hover, so don't steal focus from wherever the user was.
        onOpenAutoFocus: (event) => event.preventDefault(),
      }}
    >
      {sections.map((section) => (
        <div key={section.type} className={classes.section}>
          <div className={cn(classes.sectionHeading, section.className)}>
            <section.icon size={14} className={classes.sectionIcon} strokeWidth={2} />
            <span>{section.label}</span>
            <span>{section.recipients.length}</span>
          </div>

          <div className={classes.recipients}>
            {section.recipients.map((recipient) => (
              <RecipientRow
                key={recipient.id}
                recipient={recipient}
                signingToken={canCopySigningLink && section.hasSigningLink ? recipient.token : null}
              />
            ))}
          </div>
        </div>
      ))}
    </PopoverHover>
  );
};

type RecipientRowProps = {
  recipient: TRecipientLite;
  signingToken: string | null;
};

const RecipientRow = ({ recipient, signingToken }: RecipientRowProps) => {
  const { toast } = useToast();

  const [, copy] = useCopyToClipboard();

  const [isCopied, setIsCopied] = useState(false);
  const copiedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => clearTimeout(copiedTimeoutRef.current ?? undefined), []);

  const onCopySigningLink = () => {
    if (!signingToken) {
      return;
    }

    void copy(`${getAppUrl()}/sign/${signingToken}`).then(() => {
      setIsCopied(true);

      clearTimeout(copiedTimeoutRef.current ?? undefined);
      copiedTimeoutRef.current = setTimeout(() => setIsCopied(false), COPIED_INDICATOR_DURATION_MS);

      toast({
        title: 'Copied to clipboard',
        description: 'The signing link has been copied to your clipboard.',
      });
    });
  };

  const content = (
    <>
      <StackAvatar
        first={true}
        type={getRecipientType(recipient)}
        fallbackText={recipientAbbreviation(recipient)}
        className={classes.avatar}
      />

      <div className={classes.details}>
        <Text inherit truncate>
          {recipient.email || recipient.name}
        </Text>
        <Text inherit truncate c="dimmed">
          {RECIPIENT_ROLES_DESCRIPTION[recipient.role].roleName}
        </Text>
      </div>
    </>
  );

  if (!signingToken) {
    return <div className={classes.row}>{content}</div>;
  }

  return (
    <button
      type="button"
      className={cn(classes.row, classes.copyRow)}
      title="Click to copy signing link for sending to recipient"
      onClick={onCopySigningLink}
    >
      {content}

      {isCopied ? (
        <CheckIcon size={12} weight="bold" className={classes.copied} />
      ) : (
        <CopyIcon size={12} weight="bold" className={classes.copy} />
      )}
    </button>
  );
};

const RecipientAvatarStack = ({ recipients }: { recipients: Array<TRecipientLite> }) => {
  const sortedRecipients = useMemo(() => {
    const byId = (a: TRecipientLite, b: TRecipientLite) => a.id - b.id;

    const rejected = recipients.filter((r) => getRecipientType(r) === RecipientStatusType.REJECTED);
    const others = recipients.filter((r) => getRecipientType(r) !== RecipientStatusType.REJECTED);

    return [...rejected.sort(byId), ...others.sort(byId)];
  }, [recipients]);

  const visibleRecipients = sortedRecipients.slice(0, MAX_VISIBLE_AVATARS);
  const hiddenRecipients = sortedRecipients.slice(MAX_VISIBLE_AVATARS);

  return (
    <>
      {visibleRecipients.map((recipient, index) => {
        const isOverflowSlot = index === MAX_VISIBLE_AVATARS - 1 && hiddenRecipients.length > 0;
        const zIndex = String(50 - index * 10);

        if (isOverflowSlot) {
          return (
            <StackAvatar
              key="extra-recipients"
              first={index === 0}
              zIndex={zIndex}
              type={getExtraRecipientsType(sortedRecipients.slice(index))}
              fallbackText={`+${hiddenRecipients.length + 1}`}
            />
          );
        }

        return (
          <StackAvatar
            key={recipient.id}
            first={index === 0}
            zIndex={zIndex}
            type={getRecipientType(recipient)}
            fallbackText={recipientAbbreviation(recipient)}
          />
        );
      })}
    </>
  );
};

const groupRecipientsByStatus = (recipients: Array<TRecipientLite>) => {
  const groups: Record<RecipientStatusType, Array<TRecipientLite>> = {
    [RecipientStatusType.COMPLETED]: [],
    [RecipientStatusType.REJECTED]: [],
    [RecipientStatusType.WAITING]: [],
    [RecipientStatusType.OPENED]: [],
    [RecipientStatusType.UNSIGNED]: [],
  };

  for (const recipient of recipients) {
    groups[getRecipientType(recipient)].push(recipient);
  }

  return groups;
};

const MAX_VISIBLE_AVATARS = 5;

const COPIED_INDICATOR_DURATION_MS = 2000;

type RecipientStatusSection = {
  type: RecipientStatusType;
  label: string;
  icon: Icon;
  className: string;
  /** Whether recipients in this section still need to sign, so a signing link can be copied. */
  hasSigningLink: boolean;
};

const RECIPIENT_STATUS_SECTIONS: Array<RecipientStatusSection> = [
  {
    type: RecipientStatusType.COMPLETED,
    label: 'Completed',
    icon: CheckCircleIcon,
    className: classes.completed,
    hasSigningLink: false,
  },
  {
    type: RecipientStatusType.REJECTED,
    label: 'Rejected',
    icon: XCircleIcon,
    className: classes.rejected,
    hasSigningLink: false,
  },
  {
    type: RecipientStatusType.WAITING,
    label: 'Waiting',
    icon: ClockIcon,
    className: classes.waiting,
    hasSigningLink: true,
  },
  {
    type: RecipientStatusType.OPENED,
    label: 'Opened',
    icon: EnvelopeOpenIcon,
    className: classes.opened,
    hasSigningLink: true,
  },
  {
    type: RecipientStatusType.UNSIGNED,
    label: 'Uncompleted',
    icon: CircleDashedIcon,
    className: classes.unsigned,
    hasSigningLink: true,
  },
];
