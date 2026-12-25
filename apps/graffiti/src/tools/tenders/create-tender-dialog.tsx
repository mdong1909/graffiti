import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Button, Stack, Textarea, TextInput } from "@mantine/core";
import { GavelIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { findVendorProblem, newVendorEntry, toVendors, VendorEntries } from "./vendor-entries";
import type { VendorEntry } from "./vendor-entries";
import { TenderView } from "./views";
import { readZonedTime } from "./zoned-time";

type CreateTenderDialogProps = {
  onClose: () => void;
  onCreated: (id: string) => void;
};

export const CreateTenderDialog = ({ onClose, onCreated }: CreateTenderDialogProps) => {
  const fate = useFateClient();
  const { timeZone } = useTimeClock();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [vendors, setVendors] = useState<ReadonlyArray<VendorEntry>>(() => [newVendorEntry()]);

  const create = usePendingAction(async () => {
    const closes = readZonedTime(closesAt, timeZone);

    if (!closes) {
      return "The clocks change then, so that time doesn’t exist. Pick another deadline.";
    }

    if (closes.getTime() <= Date.now()) {
      return "Pick a deadline that hasn’t passed.";
    }

    const problem = findVendorProblem(vendors);

    if (problem) {
      return problem;
    }

    try {
      const { id } = await unwrapMutation(
        fate.mutations.tender.create({
          input: {
            title,
            description,
            closesAt: closes.toISOString(),
            vendors: toVendors(vendors),
          },
          view: TenderView,
        }),
      );

      onCreated(`${id}`);
    } catch (error) {
      return AppError.parseError(error).userMessage ?? "Couldn’t open the tender. Try again.";
    }
  });

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={GavelIcon}
      title="New tender"
      size="md"
      note="Neither the tender nor its deadline can be changed once it’s open"
      error={create.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={create.pending}>
            Open tender
          </Button>
        </>
      }
      onSubmit={(event) => {
        event.preventDefault();
        create.run();
      }}
    >
      <FormSection>
        <Stack gap="md">
          <TextInput
            label="Title"
            required
            maxLength={255}
            value={title}
            onChange={(event) => setTitle(event.currentTarget.value)}
          />
          <Textarea
            label="What the vendor will do"
            autosize
            minRows={4}
            maxLength={5000}
            value={description}
            onChange={(event) => setDescription(event.currentTarget.value)}
          />
          <TextInput
            type="datetime-local"
            label="Deadline"
            description={`In ${timeZone} time. Bids stay sealed until then, and can’t change after.`}
            required
            value={closesAt}
            onChange={(event) => setClosesAt(event.currentTarget.value)}
          />
        </Stack>
      </FormSection>
      <FormSection title="Vendors">
        <VendorEntries entries={vendors} onChange={setVendors} />
      </FormSection>
    </Dialog>
  );
};
