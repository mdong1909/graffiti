import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { CONVERSATION_LIMITS } from "@graffiti/shared/conversations/conversations.ts";
import { Button, Text, Textarea } from "@mantine/core";
import { FlagIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";

/** Asks why before reporting a comment to moderators. */
export function ReportCommentModal({
  opened,
  onClose,
  onReport,
}: {
  opened: boolean;
  onClose: () => void;
  /** Sends the report; resolves to a message when it fails. */
  onReport: (reason: string) => Promise<string | null>;
}) {
  const [reason, setReason] = useState("");
  const report = usePendingAction(
    async () => {
      const failed = await onReport(reason);
      if (!failed) {
        setReason("");
        onClose();
      }
      return failed;
    },
    { failure: "Couldn’t send the report. Try again." },
  );
  return (
    <Dialog
      icon={FlagIcon}
      opened={opened}
      onClose={onClose}
      title="Report comment"
      error={report.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton
            color="red"
            loading={report.pending}
            loadingLabel="Reporting…"
            onClick={() => void report.run()}
          >
            Report
          </LoadingButton>
        </>
      }
    >
      <FormSection>
        <Text size="sm">
          Moderators will see your name and reason, and can delete the comment.{" "}
          {CONVERSATION_LIMITS.reportsToHide} reports hide it until a moderator reviews it.
        </Text>
        <Textarea
          label="Reason"
          placeholder="Optional"
          autosize
          minRows={2}
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.currentTarget.value)}
        />
      </FormSection>
    </Dialog>
  );
}
