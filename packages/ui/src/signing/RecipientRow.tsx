import { Group, Text } from "@mantine/core";
import { CheckIcon, PaperPlaneTiltIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { ControlNote } from "../ControlNote.tsx";
import { ListRow } from "../ListRow.tsx";
import { LoadingButton } from "../LoadingButton.tsx";

type RecipientRowProps = {
  email: string;
  role: string;
  /** How far they have got, as a `Badge`. */
  status?: ReactNode;
  /** In their own words, why they said no. */
  reason?: string | null | undefined;
  /** The one thing to do about them: a small button. */
  action?: ReactNode;
  /** Why that didn't work. */
  error?: string | null | undefined;
};

/** Someone asked to sign, in a `RowList`: how far they have got, level with what can be done about them. */
export const RecipientRow = ({ email, role, status, reason, action, error }: RecipientRowProps) => (
  <ListRow
    mark={<AccountAvatar name={email} size={28} />}
    title={email}
    summary={role}
    end={
      <Group gap="xs" wrap="nowrap">
        {status}
        {action}
      </Group>
    }
    detail={
      (reason || error) && (
        <>
          {reason && (
            <Text size="sm" c="dimmed">
              “{reason}”
            </Text>
          )}
          <ControlNote>{error}</ControlNote>
        </>
      )
    }
  />
);

type ResendButtonProps = {
  isSending?: boolean;
  isSent: boolean;
  onResend: () => void;
};

/** Emails someone their request again, and then says it did. */
export const ResendButton = ({ isSending = false, isSent, onResend }: ResendButtonProps) => (
  <LoadingButton
    size="xs"
    variant="default"
    leftSection={isSent ? <CheckIcon size={14} /> : <PaperPlaneTiltIcon size={14} />}
    loading={isSending}
    loadingLabel="Sending…"
    disabled={isSent}
    onClick={onResend}
  >
    {isSent ? "Sent" : "Resend"}
  </LoadingButton>
);
