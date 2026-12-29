import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { ZContractorEmailSchema } from "@graffiti/shared/vendors/inputs.ts";
import type { VendorContact } from "@graffiti/shared/vendors/vendor.ts";
import { Button, Checkbox, Stack, TextInput } from "@mantine/core";
import { UserPlusIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";

type VendorInviteDialogProps = {
  vendorName: string;
  /** The ones with an email who aren't there yet. */
  contacts: ReadonlyArray<VendorContact>;
  onInvite: (emails: ReadonlyArray<string>) => Promise<PendingActionOutcome>;
  onClose: () => void;
};

export const VendorInviteDialog = ({
  vendorName,
  contacts,
  onInvite,
  onClose,
}: VendorInviteDialogProps) => {
  const [picked, setPicked] = useState<ReadonlyArray<string>>([]);
  const [typed, setTyped] = useState("");

  const invite = usePendingAction(async () => {
    const emails = [...picked, ...(typed.trim() === "" ? [] : [typed])];

    if (emails.length === 0) {
      return "Pick someone, or type an email address.";
    }

    if (!emails.every((email) => ZContractorEmailSchema.safeParse(email).success)) {
      return "That isn’t an email address.";
    }

    const problem = await onInvite(emails);

    if (!problem) {
      onClose();
    }

    return problem;
  });

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={UserPlusIcon}
      title={`Invite people from ${vendorName}`}
      description="Each gets an email with a link that works for 7 days. They see every issue in the vendor’s projects, any shared with them, and the files they upload."
      error={invite.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton type="submit" loading={invite.pending} loadingLabel="Inviting…">
            Invite
          </LoadingButton>
        </>
      }
      onSubmit={(event) => {
        event.preventDefault();
        invite.run();
      }}
    >
      {contacts.length > 0 && (
        <FormSection title="Saved contacts">
          <Checkbox.Group value={[...picked]} onChange={setPicked}>
            <Stack gap="sm">
              {contacts.map(({ id, name, email }) => (
                <Checkbox
                  key={id}
                  value={email}
                  label={name || email}
                  description={name === "" ? undefined : email}
                />
              ))}
            </Stack>
          </Checkbox.Group>
        </FormSection>
      )}
      <FormSection>
        <TextInput
          type="email"
          label={contacts.length > 0 ? "Someone else’s email" : "Email"}
          maxLength={254}
          value={typed}
          onChange={(event) => setTyped(event.currentTarget.value)}
        />
      </FormSection>
    </Dialog>
  );
};
