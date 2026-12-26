import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Button } from "@mantine/core";
import { UserPlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { findVendorProblem } from "./find-vendor-problem";
import { newVendorEntry, toVendors, VendorEntries } from "./vendor-entries";
import type { VendorEntry } from "./vendor-entries";
import { TenderView } from "./views";
import type { VendorChoice } from "./views";

type InviteVendorsDialogProps = {
  tenderId: string;
  /** The vendors there are to pick from. */
  vendorChoices: ReadonlyArray<VendorChoice>;
  onClose: () => void;
};

export const InviteVendorsDialog = ({
  tenderId,
  vendorChoices,
  onClose,
}: InviteVendorsDialogProps) => {
  const fate = useFateClient();
  const [vendors, setVendors] = useState<ReadonlyArray<VendorEntry>>(() => [newVendorEntry()]);

  const invite = usePendingAction(async () => {
    const problem = findVendorProblem(vendors);

    if (problem) {
      return problem;
    }

    try {
      await unwrapMutation(
        fate.mutations.tender.inviteVendors({
          input: {
            id: tenderId,
            vendors: toVendors(vendors),
          },
          view: TenderView,
        }),
      );
    } catch (error) {
      return AppError.parseError(error).userMessage ?? "Couldn’t invite them. Try again.";
    }

    onClose();
  });

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={UserPlusIcon}
      title="Invite vendors"
      size="md"
      error={invite.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton type="submit" loading={invite.pending} loadingLabel="Sending…">
            Send invites
          </LoadingButton>
        </>
      }
      onSubmit={(event) => {
        event.preventDefault();
        invite.run();
      }}
    >
      <FormSection>
        <VendorEntries entries={vendors} onChange={setVendors} choices={vendorChoices} />
      </FormSection>
    </Dialog>
  );
};
