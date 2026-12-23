import { useCopyToClipboard } from "@graffiti/client/hooks/use-copy-to-clipboard.ts";
import {
  getRecipientAvatarStatus,
  getRecipientType,
  RecipientStatusType,
} from "@graffiti/client/recipient-type.ts";
import { RECIPIENT_ROLES_DESCRIPTION } from "@graffiti/shared/constants/recipient-roles.ts";
import type { TRecipientLite } from "@graffiti/shared/types/recipient.ts";
import { Text, UnstyledButton } from "@mantine/core";
import {
  CheckCircleIcon,
  CheckIcon,
  CircleDashedIcon,
  ClockIcon,
  CopyIcon,
  EnvelopeOpenIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";

import { OverlapStack } from "../OverlapStack.tsx";
import { TipPopover } from "../TipPopover.tsx";
import { RecipientAvatar } from "./RecipientAvatar.tsx";

import classes from "./RecipientStack.module.css";

type RecipientStackProps = {
  recipients: ReadonlyArray<StackRecipient>;
  /**
   * Their signing link, which their row in the list copies, or null for someone whose link can't be shown.
   * Leave it out when nobody can sign any more.
   */
  getSigningLink?: (recipient: StackRecipient) => string | null;
};

/** Who a document was sent to, as overlapping avatars that open a list of everyone under how far they've got. */
export const RecipientStack = ({ recipients, getSigningLink }: RecipientStackProps) => {
  const sections = useMemo(() => {
    const groups = groupRecipientsByStatus(recipients);

    return RECIPIENT_STATUS_SECTIONS.flatMap((section) =>
      groups[section.type].length > 0 ? [{ ...section, recipients: groups[section.type] }] : [],
    );
  }, [recipients]);

  return (
    <TipPopover
      variant="card"
      content={
        <>
          {sections.map((section) => (
            <div key={section.type} className={classes.section}>
              <div className={`${classes.sectionHeading} ${section.className}`}>
                <section.icon size={14} className={classes.sectionIcon} strokeWidth={2} />
                <span>{section.label}</span>
                <span>{section.recipients.length}</span>
              </div>

              <div className={classes.recipients}>
                {section.recipients.map((recipient) => (
                  <RecipientRow
                    key={recipient.id}
                    recipient={recipient}
                    signingLink={(section.hasSigningLink && getSigningLink?.(recipient)) || null}
                  />
                ))}
              </div>
            </div>
          ))}
        </>
      }
    >
      <UnstyledButton aria-label="Recipients">
        <RecipientAvatarStack recipients={recipients} />
      </UnstyledButton>
    </TipPopover>
  );
};

export type StackRecipient = Pick<
  TRecipientLite,
  "id" | "name" | "email" | "role" | "signingStatus" | "readStatus" | "sendStatus"
>;

type RecipientRowProps = {
  recipient: StackRecipient;
  signingLink: string | null;
};

const RecipientRow = ({ recipient, signingLink }: RecipientRowProps) => {
  const [, copy] = useCopyToClipboard();

  const [isCopied, setIsCopied] = useState(false);
  const copiedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => clearTimeout(copiedTimeoutRef.current ?? undefined), []);

  const onCopySigningLink = () => {
    if (!signingLink) {
      return;
    }

    void copy(signingLink).then(() => {
      setIsCopied(true);

      clearTimeout(copiedTimeoutRef.current ?? undefined);
      copiedTimeoutRef.current = setTimeout(() => setIsCopied(false), COPIED_INDICATOR_DURATION_MS);
    });
  };

  const content = (
    <>
      <RecipientAvatar
        recipient={recipient}
        status={getRecipientAvatarStatus(recipient)}
        size={AVATAR_SIZE}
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

  if (!signingLink) {
    return <div className={classes.row}>{content}</div>;
  }

  return (
    <button
      type="button"
      className={`${classes.row} ${classes.copyRow}`}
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

const RecipientAvatarStack = ({ recipients }: { recipients: ReadonlyArray<StackRecipient> }) => {
  const sortedRecipients = useMemo(() => {
    const byId = (a: StackRecipient, b: StackRecipient) => a.id - b.id;

    const rejected = recipients.filter((r) => getRecipientType(r) === RecipientStatusType.REJECTED);
    const others = recipients.filter((r) => getRecipientType(r) !== RecipientStatusType.REJECTED);

    return [...rejected.sort(byId), ...others.sort(byId)];
  }, [recipients]);

  return (
    <OverlapStack
      size={AVATAR_SIZE}
      max={MAX_VISIBLE_AVATARS}
      // The button around it is named, and its popover lists everyone.
      aria-hidden
      items={sortedRecipients.map((recipient) => ({
        key: String(recipient.id),
        name: recipient.name || recipient.email,
        mark: (
          <RecipientAvatar
            recipient={recipient}
            status={getRecipientAvatarStatus(recipient)}
            size={AVATAR_SIZE}
          />
        ),
      }))}
    />
  );
};

const groupRecipientsByStatus = (recipients: ReadonlyArray<StackRecipient>) => {
  const groups: Record<RecipientStatusType, Array<StackRecipient>> = {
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

const MAX_VISIBLE_AVATARS = 4;

const AVATAR_SIZE = 28;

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
    label: "Completed",
    icon: CheckCircleIcon,
    className: classes.completed,
    hasSigningLink: false,
  },
  {
    type: RecipientStatusType.REJECTED,
    label: "Rejected",
    icon: XCircleIcon,
    className: classes.rejected,
    hasSigningLink: false,
  },
  {
    type: RecipientStatusType.WAITING,
    label: "Waiting",
    icon: ClockIcon,
    className: classes.waiting,
    hasSigningLink: true,
  },
  {
    type: RecipientStatusType.OPENED,
    label: "Opened",
    icon: EnvelopeOpenIcon,
    className: classes.opened,
    hasSigningLink: true,
  },
  {
    type: RecipientStatusType.UNSIGNED,
    label: "Uncompleted",
    icon: CircleDashedIcon,
    className: classes.unsigned,
    hasSigningLink: true,
  },
];
